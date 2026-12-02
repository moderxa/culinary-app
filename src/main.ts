import {
  fetchRecipes,
  createRecipeOnServer,
  setFavorite,
  deleteRecipeOnServer,
  updateRecipeOnServer
} from "./api.js";
import { LoadState, errorMessage, assertNever } from "./state.js";
import { filterRecipes, deleteRecipe, sortRecipes, paginate } from "./recipes.js";
import {
  renderRecipes,
  renderMessage,
  getFilter,
  updateCategoryCounts,
  retryButton,
  formMessage,
  recipeForm,
  sortKeySelect,
  sortDirectionSelect,
  editRecipeForm,
  editRecipeId,
  editRecipeTitle,
  editRecipeCategory,
  editRecipeServings,
  editRecipeTime,
  editRecipeIngredients,
  editRecipeInstructions,
  editMessage,
  cancelEditButton,
  pagination,
  prevPageButton,
  nextPageButton,
  pageInfo,
  recentRecipesContainer,
  renderRecentRecipes
} from "./ui.js";
import { addRecentRecipe, getRecentRecipes } from "./recent.js";
import { withRetry } from "./retry.js";
import { debounce } from "./debounce.js";
import { isCategory } from "./parse.js";
import type { Recipe, RecipeDraft, NewRecipe, RecipeSortKey, RecipeUpdate } from "./types.js";

let state: LoadState = { status: "loading" };
let searchController: AbortController | undefined;

let currentPage = 1;
const PAGE_SIZE = 6;
let editFormDirty = false;

function setState(next: LoadState): void {
  state = next;
  render();
}

function updateRecipes(change: (list: Recipe[]) => Recipe[]): void {
  if (state.status !== "success") return;
  setState({ status: "success", recipes: change(state.recipes) });
}

function closeEditForm(): void {
  editFormDirty = false;
  editRecipeForm.reset();
  editRecipeForm.hidden = true;
}

function showRecipeDetails(id: string): void {
  if (state.status !== "success") return;
  const recipe = state.recipes.find((item) => item.id === id);
  if (!recipe) return;

  addRecentRecipe(recipe.id);
  renderRecentRecipes(getRecentRecipes(state.recipes));

  window.alert(
    `${recipe.title}\n\n` +
    `Категория: ${recipe.category}\n` +
    `Время: ${recipe.cookingTime} мин.\n` +
    `Порций: ${recipe.servings}\n\n` +
    `Ингредиенты:\n${recipe.ingredients.join("\n")}\n\n` +
    `Приготовление:\n${recipe.instructions}`
  );
}

function render(): void {
  retryButton.hidden = state.status !== "error";

  switch (state.status) {
    case "loading":
      pagination.hidden = true;
      renderMessage("Загружаем рецепты...");
      break;
    case "error":
      pagination.hidden = true;
      renderMessage(`Не удалось загрузить: ${state.message}`);
      break;
    case "success": {
      updateCategoryCounts(state.recipes);
      renderRecentRecipes(getRecentRecipes(state.recipes));

      const filtered = filterRecipes(state.recipes, getFilter());
      const sortKey = sortKeySelect.value as RecipeSortKey | "";
      const sortDir = sortDirectionSelect.value === "desc" ? "desc" : "asc";
      const sorted = sortKey ? sortRecipes(filtered, sortKey, sortDir) : filtered;

      const totalPages = Math.max(1, Math.ceil(sorted.length / PAGE_SIZE));
      currentPage = Math.min(currentPage, totalPages);

      const visibleRecipes = paginate(sorted, currentPage, PAGE_SIZE);
      renderRecipes(visibleRecipes, "recipe-list");

      pagination.hidden = sorted.length <= PAGE_SIZE;
      pageInfo.textContent = `Страница ${currentPage} из ${totalPages}`;
      prevPageButton.disabled = currentPage === 1;
      nextPageButton.disabled = currentPage === totalPages;
      break;
    }
    default:
      assertNever(state);
  }
}

async function performSearch(): Promise<void> {
  currentPage = 1;
  searchController?.abort();
  searchController = new AbortController();
  const { signal } = searchController;

  const searchInput = document.getElementById("search") as HTMLInputElement | null;
  const query = searchInput?.value || "";

  try {
    const recipes = await fetchRecipes(query, signal);
    setState({ status: "success", recipes });
  } catch (error: unknown) {
    if (error instanceof DOMException && error.name === "AbortError") return;
    setState({ status: "error", message: errorMessage(error) });
  }
}

function setupEvents(): void {
  const searchInput = document.getElementById("search");
  const categorySelect = document.getElementById("category-filter");
  const favsCheckbox = document.getElementById("favorites-only");
  const timeCheckbox = document.getElementById("max-time-30");
  const sortCheckbox = document.getElementById("sort-by-time");
  const recipeListBlock = document.getElementById("recipe-list");

  categorySelect?.addEventListener("change", () => { currentPage = 1; render(); });
  favsCheckbox?.addEventListener("change", () => { currentPage = 1; render(); });
  timeCheckbox?.addEventListener("change", () => { currentPage = 1; render(); });
  sortCheckbox?.addEventListener("change", () => { currentPage = 1; render(); });

  sortKeySelect.addEventListener("change", () => { currentPage = 1; render(); });
  sortDirectionSelect.addEventListener("change", () => { currentPage = 1; render(); });

  prevPageButton.addEventListener("click", () => {
    if (currentPage > 1) {
      currentPage -= 1;
      render();
    }
  });

  nextPageButton.addEventListener("click", () => {
    currentPage += 1;
    render();
  });

  searchInput?.addEventListener("input", debounce(() => { void performSearch(); }, 300));

  const clearBtn = document.getElementById("clear-filters-btn");
  clearBtn?.addEventListener("click", () => {
    if (searchInput) (searchInput as HTMLInputElement).value = "";
    if (categorySelect) (categorySelect as HTMLSelectElement).value = "Все";
    if (favsCheckbox) (favsCheckbox as HTMLInputElement).checked = false;
    if (timeCheckbox) (timeCheckbox as HTMLInputElement).checked = false;
    if (sortCheckbox) (sortCheckbox as HTMLInputElement).checked = false;

    sortKeySelect.value = "";
    sortDirectionSelect.value = "asc";
    currentPage = 1;

    void performSearch();
  });

  retryButton.addEventListener("click", () => void init());

  recentRecipesContainer.addEventListener("click", (event) => {
    const target = event.target;
    if (!(target instanceof HTMLElement)) return;

    const button = target.closest<HTMLButtonElement>('button[data-action="details"]');
    const id = button?.dataset.id;
    if (id) {
      showRecipeDetails(id);
    }
  });

  recipeListBlock?.addEventListener("click", async (event) => {
    const target = event.target as HTMLElement;
    const button = target.closest("button");
    if (!button) return;

    const action = button.getAttribute("data-action");
    const id = button.getAttribute("data-id");
    if (!action || !id || state.status !== "success") return;

    if (action === "details") {
      showRecipeDetails(id);
      return;
    }

    if (action === "edit") {
      const current = state.recipes.find((recipe) => recipe.id === id);
      if (!current) return;

      editFormDirty = false;
      editRecipeId.value = current.id;
      editRecipeTitle.value = current.title;
      editRecipeCategory.value = current.category;
      editRecipeServings.value = String(current.servings);
      editRecipeTime.value = String(current.cookingTime);
      editRecipeIngredients.value = current.ingredients.join(", ");
      editRecipeInstructions.value = current.instructions;
      editMessage.textContent = "";
      editRecipeForm.hidden = false;
      editRecipeForm.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }

    try {
      if (action === "favorite") {
        const current = state.recipes.find((r) => r.id === id);
        if (!current) return;
        const updated = await setFavorite(id, !current.favorite);
        updateRecipes((list) => list.map((r) => (r.id === id ? updated : r)));
      } else if (action === "delete") {
        await deleteRecipeOnServer(id);
        updateRecipes((list) => deleteRecipe(list, id));
      }
    } catch (error: unknown) {
      alert(`Не удалось выполнить действие: ${errorMessage(error)}`);
    }
  });

  editRecipeForm.addEventListener("input", () => {
    editFormDirty = true;
  });

  window.addEventListener("beforeunload", (event: BeforeUnloadEvent) => {
    if (!editFormDirty) return;
    event.preventDefault();
    event.returnValue = "";
  });

  cancelEditButton.addEventListener("click", () => {
    if (editFormDirty && !window.confirm("Отменить редактирование? Несохранённые изменения пропадут.")) {
      return;
    }
    closeEditForm();
  });

  editRecipeForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (state.status !== "success") return;

    const category = editRecipeCategory.value;
    if (!isCategory(category)) return;

    const id = editRecipeId.value;
    const changes: RecipeUpdate = {
      title: editRecipeTitle.value.trim(),
      category,
      servings: Number(editRecipeServings.value),
      cookingTime: Number(editRecipeTime.value),
      ingredients: editRecipeIngredients.value.split(",").map((x) => x.trim()).filter(Boolean),
      instructions: editRecipeInstructions.value.trim()
    };

    try {
      const updated = await updateRecipeOnServer(id, changes);
      updateRecipes((list) => list.map((recipe) => (recipe.id === id ? updated : recipe)));
      formMessage.textContent = "Изменения сохранены.";
      closeEditForm();
    } catch (error: unknown) {
      editMessage.textContent = errorMessage(error);
    }
  });

  recipeForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    formMessage.textContent = "";

    const formData = new FormData(recipeForm);
    const title = String(formData.get("title")).trim();
    const category = String(formData.get("category"));
    const servings = Number(formData.get("servings"));
    const cookingTime = Number(formData.get("cookingTime"));
    const ingredients = String(formData.get("ingredients")).split(",").map((i) => i.trim()).filter(Boolean);
    const instructions = String(formData.get("instructions")).trim();

    if (!title || !instructions || ingredients.length === 0 || !isCategory(category)) {
      formMessage.textContent = "Заполните все поля формы корректно.";
      return;
    }

    const draft: RecipeDraft = { title, category, servings, cookingTime, ingredients, instructions };
    const newRecipe: NewRecipe = { ...draft, favorite: false };

    try {
      const created = await createRecipeOnServer(newRecipe);
      updateRecipes((list) => [created, ...list]);
      recipeForm.reset();
      formMessage.textContent = "Рецепт добавлен успешно.";
    } catch (error: unknown) {
      formMessage.textContent = `Не удалось сохранить рецепт: ${errorMessage(error)}`;
    }
  });
}

async function init(): Promise<void> {
  setState({ status: "loading" });
  try {
    const recipes = await withRetry(() => fetchRecipes(), 3, 1000);
    setState({ status: "success", recipes });
  } catch (error: unknown) {
    setState({ status: "error", message: errorMessage(error) });
  }
}

setupEvents();
void init();
