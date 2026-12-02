import { type Recipe, type Category, type RecipeFilter } from "./types.js";

function requireElement<T extends HTMLElement>(selector: string): T {
  const elem = document.querySelector(selector);
  if (!elem) throw new Error(`Элемент не найден: ${selector}`);
  return elem as T;
}

export const retryButton = requireElement<HTMLButtonElement>("#retry-button");
export const formMessage = requireElement<HTMLParagraphElement>("#form-message");
export const recipeForm = requireElement<HTMLFormElement>("#recipe-form");

export const sortKeySelect = requireElement<HTMLSelectElement>("#sort-key");
export const sortDirectionSelect = requireElement<HTMLSelectElement>("#sort-direction");

export const editRecipeForm = requireElement<HTMLFormElement>("#edit-recipe-form");
export const editRecipeId = requireElement<HTMLInputElement>("#edit-recipe-id");
export const editRecipeTitle = requireElement<HTMLInputElement>("#edit-recipe-title");
export const editRecipeCategory = requireElement<HTMLSelectElement>("#edit-recipe-category");
export const editRecipeServings = requireElement<HTMLInputElement>("#edit-recipe-servings");
export const editRecipeTime = requireElement<HTMLInputElement>("#edit-recipe-time");
export const editRecipeIngredients = requireElement<HTMLTextAreaElement>("#edit-recipe-ingredients");
export const editRecipeInstructions = requireElement<HTMLTextAreaElement>("#edit-recipe-instructions");
export const editMessage = requireElement<HTMLParagraphElement>("#edit-message");
export const cancelEditButton = requireElement<HTMLButtonElement>("#cancel-edit");

// Новые элементы пагинации и недавних рецептов
export const pagination = requireElement<HTMLDivElement>("#pagination");
export const prevPageButton = requireElement<HTMLButtonElement>("#prev-page");
export const nextPageButton = requireElement<HTMLButtonElement>("#next-page");
export const pageInfo = requireElement<HTMLSpanElement>("#page-info");
export const recentRecipesContainer = requireElement<HTMLDivElement>("#recent-recipes");

function isValidUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

export function updateCategoryCounts(recipes: Recipe[]): void {
  const categories: Category[] = ["Завтрак", "Обед", "Ужин", "Десерт"];
  categories.forEach((cat) => {
    const count = recipes.filter((r) => r.category === cat).length;
    const elem = document.getElementById(`count-${cat}`);
    if (elem) {
      elem.textContent = `(${count})`;
    }
  });
}

export function renderRecipes(recipes: Recipe[], containerId: string): void {
  const container = document.getElementById(containerId);
  if (!container) return;

  container.innerHTML = "";

  if (recipes.length === 0) {
    container.innerHTML = "<p>Рецепты не найдены</p>";
    return;
  }

  recipes.forEach((recipe) => {
    const card = document.createElement("div");
    card.className = "recipe-card";
    if (recipe.favorite) {
      card.classList.add("is-favorite");
    }

    const imageHtml = recipe.imageUrl && isValidUrl(recipe.imageUrl)
      ? `<img src="${recipe.imageUrl}" alt="${recipe.title}" style="max-width:100%; height:auto; display:block; border-radius:4px; margin-bottom:10px;">`
      : "";

    card.innerHTML = `
      ${imageHtml}
      <h3>${recipe.title}</h3>
      <p>Категория: ${recipe.category}</p>
      <p>Порции: ${recipe.servings} | Время: ${recipe.cookingTime} мин.</p>
      <p>Ингредиенты: ${recipe.ingredients.join(", ")}</p>
      <p>${recipe.instructions}</p>
      <button type="button" class="fav-btn" data-action="favorite" data-id="${recipe.id}">${recipe.favorite ? "Из избранного" : "В избранное"}</button>
      <button type="button" class="details-btn" data-action="details" data-id="${recipe.id}" style="margin-left: 8px;">Подробнее</button>
      <button type="button" class="edit-btn" data-action="edit" data-id="${recipe.id}" style="margin-left: 8px;">Редактировать</button>
      <button type="button" class="delete-btn" data-action="delete" data-id="${recipe.id}" style="margin-left: 8px;">Удалить</button>
    `;

    container.appendChild(card);
  });
}

export function renderRecentRecipes(recipes: Recipe[]): void {
  recentRecipesContainer.replaceChildren();

  if (recipes.length === 0) {
    const message = document.createElement("p");
    message.textContent = "Вы пока не открывали рецепты.";
    recentRecipesContainer.append(message);
    return;
  }

  for (const recipe of recipes) {
    const button = document.createElement("button");
    button.type = "button";
    button.dataset.action = "details";
    button.dataset.id = recipe.id;
    button.textContent = recipe.title;
    recentRecipesContainer.append(button);
  }
}

export function getFilter(): RecipeFilter {
  const searchInput = document.getElementById("search") as HTMLInputElement | null;
  const categorySelect = document.getElementById("category-filter") as HTMLSelectElement | null;
  const favsCheckbox = document.getElementById("favorites-only") as HTMLInputElement | null;
  const timeCheckbox = document.getElementById("max-time-30") as HTMLInputElement | null;
  const sortCheckbox = document.getElementById("sort-by-time") as HTMLInputElement | null;

  return {
    query: searchInput?.value || "",
    category: (categorySelect?.value as RecipeFilter["category"]) || "Все",
    favoritesOnly: favsCheckbox?.checked || false,
    maxTime30: timeCheckbox?.checked || false,
    sortByTime: sortCheckbox?.checked || false,
  };
}

export function renderMessage(text: string): void {
  const recipelist = document.getElementById("recipe-list");
  if (recipelist) {
    recipelist.innerHTML = `<p>${text}</p>`;
  }
}
