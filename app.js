'use strict';

const STORAGE_KEYS = {
  folders: 'breakfast.folders',
  recipes: 'breakfast.recipes'
};

const $ = (id) => document.getElementById(id);

let folders = [];
let recipes = [];
let currentFolderId = null;
let editingFolderId = null;
let editingRecipeId = null;
let activeRecipeId = null;
let toastTimer = null;

function uid() {
  return crypto.randomUUID
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function escapeHTML(value) {
  return String(value ?? '').replace(/[&<>"']/g, char => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  })[char]);
}

function loadData() {
  try {
    folders = JSON.parse(localStorage.getItem(STORAGE_KEYS.folders) || '[]');
    recipes = JSON.parse(localStorage.getItem(STORAGE_KEYS.recipes) || '[]');
  } catch {
    folders = [];
    recipes = [];
  }
  if (!Array.isArray(folders)) folders = [];
  if (!Array.isArray(recipes)) recipes = [];
}

function saveData() {
  localStorage.setItem(STORAGE_KEYS.folders, JSON.stringify(folders));
  localStorage.setItem(STORAGE_KEYS.recipes, JSON.stringify(recipes));
}

function showToast(message) {
  const el = $('toast');
  if (!el) return;
  el.textContent = message;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2400);
}

function openDialog(id) {
  const d = $(id);
  if (!d) return;
  if (typeof d.showModal === 'function') d.showModal();
  else d.setAttribute('open', '');
}

function closeDialog(id) {
  const d = $(id);
  if (!d) return;
  if (typeof d.close === 'function') d.close();
  else d.removeAttribute('open');
}

function setText(id, v) { const el = $(id); if (el) el.textContent = v; }
function setValue(id, v) { const el = $(id); if (el) el.value = v ?? ''; }

/* =========================================
   FOLDERS
========================================= */

function renderFolders() {
  const list = $('foldersList');
  const empty = $('foldersEmpty');
  if (!list) return;

  const query = ($('folderSearch')?.value || '').trim().toLowerCase();

  const matchedFolderIds = new Set();
  folders.filter(f => f.name.toLowerCase().includes(query))
    .forEach(f => matchedFolderIds.add(f.id));
  recipes.filter(r => r.name.toLowerCase().includes(query))
    .forEach(r => matchedFolderIds.add(r.folderId));

  const visible = folders.filter(f => matchedFolderIds.has(f.id));

  empty?.classList.toggle('hidden', visible.length > 0);

  list.innerHTML = visible.map(folder => {
    const count = recipes.filter(r => r.folderId === folder.id).length;
    return `
      <article class="list-item">
        <div class="row">
          <button class="row-main" data-open-folder="${folder.id}" type="button"
            style="background:transparent;text-align:left;padding:0;border:0;color:inherit;">
            <strong>${escapeHTML(folder.name)}</strong>
            <small>${count} рецептов</small>
          </button>
          <div class="row-actions">
            <button class="row-icon-button" data-edit-folder="${folder.id}" type="button" aria-label="Изменить">✎</button>
            <button class="row-icon-button" data-delete-folder="${folder.id}" type="button" aria-label="Удалить">×</button>
          </div>
        </div>
      </article>
    `;
  }).join('');
}

function openFolderDialog(id = null) {
  editingFolderId = id;
  const folder = id ? folders.find(f => f.id === id) : null;

  setText('folderModalTitle', folder ? 'Изменить раздел' : 'Новый раздел');
  $('folderForm')?.reset();
  if (folder) setValue('inputFolderName', folder.name);
  openDialog('folderDialog');
}

function saveFolderFromForm(event) {
  event.preventDefault();
  const name = $('inputFolderName').value.trim();
  if (!name) { showToast('Введи название раздела'); return; }

  if (editingFolderId) {
    const folder = folders.find(f => f.id === editingFolderId);
    if (folder) folder.name = name;
  } else {
    folders.push({ id: uid(), name, createdAt: new Date().toISOString() });
  }

  editingFolderId = null;
  saveData();
  closeDialog('folderDialog');
  renderFolders();
  showToast('Сохранено');
}

function deleteFolder(id) {
  if (!confirm('Удалить раздел и все рецепты в нём?')) return;
  folders = folders.filter(f => f.id !== id);
  recipes = recipes.filter(r => r.folderId !== id);
  saveData();
  renderFolders();
  showToast('Раздел удалён');
}

function openFolder(folderId) {
  currentFolderId = folderId;
  const folder = folders.find(f => f.id === folderId);
  if (!folder) return;

  setText('folderTitle', folder.name);
  renderRecipes();
  showPage('recipesPage');
}

/* =========================================
   RECIPES
========================================= */

function renderRecipes() {
  const list = $('recipesList');
  const empty = $('recipesEmpty');
  if (!list) return;

  const items = recipes
    .filter(r => r.folderId === currentFolderId)
    .sort((a, b) => a.name.localeCompare(b.name, 'ru'));

  empty?.classList.toggle('hidden', items.length > 0);

  list.innerHTML = items.map(recipe => `
    <article class="list-item">
      <div class="row">
        <button class="row-main" data-open-recipe="${recipe.id}" type="button"
          style="background:transparent;text-align:left;padding:0;border:0;color:inherit;">
          <strong>${escapeHTML(recipe.name)}</strong>
          <small>${recipe.ingredients?.length || 0} ингредиентов</small>
        </button>
        <div class="row-actions">
          <button class="row-icon-button" data-edit-recipe="${recipe.id}" type="button" aria-label="Изменить">✎</button>
          <button class="row-icon-button" data-delete-recipe="${recipe.id}" type="button" aria-label="Удалить">×</button>
        </div>
      </div>
    </article>
  `).join('');
}

function createIngredientRow(ingredient = { name: '', grams: '' }) {
  const row = document.createElement('div');
  row.className = 'ingredient-row';
  row.innerHTML = `
    <input class="ingredient-name" placeholder="Ингредиент" value="${escapeHTML(ingredient.name)}">
    <input class="ingredient-grams" type="number" min="0" step="any" placeholder="г" value="${escapeHTML(ingredient.grams)}">
    <button class="row-icon-button remove-ingredient" type="button" aria-label="Удалить">×</button>
  `;
  row.querySelector('.remove-ingredient').addEventListener('click', () => row.remove());
  $('ingredientsEditor').appendChild(row);
}

function openRecipeDialog(id = null) {
  editingRecipeId = id;
  const recipe = id ? recipes.find(r => r.id === id) : null;

  setText('recipeModalTitle', recipe ? 'Изменить рецепт' : 'Новый рецепт');
  $('recipeForm')?.reset();
  $('ingredientsEditor').innerHTML = '';

  if (recipe) {
    setValue('inputRecipeName', recipe.name);
    setValue('inputRecipeSteps', recipe.steps || '');
    (recipe.ingredients || []).forEach(createIngredientRow);
  } else {
    createIngredientRow();
  }

  openDialog('recipeDialog');
}

function saveRecipeFromForm(event) {
  event.preventDefault();

  const name = $('inputRecipeName').value.trim();
  const steps = $('inputRecipeSteps').value.trim();
  if (!name) { showToast('Введи название рецепта'); return; }

  const rows = [...$('ingredientsEditor').querySelectorAll('.ingredient-row')];
  const ingredients = rows.map(row => ({
    name: row.querySelector('.ingredient-name').value.trim(),
    grams: row.querySelector('.ingredient-grams').value.trim()
  })).filter(i => i.name);

  if (editingRecipeId) {
    const recipe = recipes.find(r => r.id === editingRecipeId);
    if (recipe) {
      recipe.name = name;
      recipe.steps = steps;
      recipe.ingredients = ingredients;
    }
  } else {
    recipes.push({
      id: uid(),
      folderId: currentFolderId,
      name,
      steps,
      ingredients,
      createdAt: new Date().toISOString()
    });
  }

  editingRecipeId = null;
  saveData();
  closeDialog('recipeDialog');
  renderRecipes();
  renderFolders();
  showToast('Рецепт сохранён');
}

function deleteRecipe(id) {
  if (!confirm('Удалить рецепт?')) return;
  recipes = recipes.filter(r => r.id !== id);
  saveData();
  renderRecipes();
  renderFolders();
  showToast('Рецепт удалён');
}

/* =========================================
   CHECK INGREDIENTS
========================================= */

function openCheckDialog(recipeId) {
  const recipe = recipes.find(r => r.id === recipeId);
  if (!recipe) return;
  activeRecipeId = recipeId;

  setText('checkTitle', recipe.name);

  const container = $('checkIngredients');
  container.innerHTML = (recipe.ingredients || []).map((ing, index) => `
    <div class="check-row">
      <button class="check-emoji-button" data-check-ingredient="${index}" type="button" aria-label="Отметить">
        🤍
      </button>
      <span class="check-name">${escapeHTML(ing.name)}</span>
      <span class="check-grams">${escapeHTML(ing.grams)} г</span>
    </div>
  `).join('');

  const steps = $('cookingSteps');
  steps.classList.add('hidden');
  steps.textContent = '';

  openDialog('checkDialog');
}

function confirmIngredients() {
  const recipe = recipes.find(r => r.id === activeRecipeId);
  if (!recipe) return;

  const steps = $('cookingSteps');
  steps.textContent = recipe.steps || 'Описание приготовления пока не добавлено.';
  steps.classList.remove('hidden');
}

/* =========================================
   NAVIGATION
========================================= */

function showPage(pageId) {
  document.querySelectorAll('.page').forEach(page => {
    page.classList.toggle('active', page.id === pageId);
  });
}

/* =========================================
   EXPORT / IMPORT
========================================= */

function exportData() {
  const data = {
    app: 'BREAKFAST RECIPES',
    version: 1,
    exportedAt: new Date().toISOString(),
    folders,
    recipes
  };
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `breakfast-recipes-${new Date().toISOString().slice(0, 10)}.json`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  showToast('Файл экспортирован');
}

function importDataObject(data) {
  if (!data || !Array.isArray(data.folders) || !Array.isArray(data.recipes)) {
    showToast('Неверный формат данных');
    return;
  }

  const incomingFolders = data.folders;
  const incomingRecipes = data.recipes;

  incomingFolders.forEach(folder => {
    const exists = folders.find(f => f.name.toLowerCase() === String(folder.name || '').toLowerCase());
    if (!exists) {
      folders.push({
        id: folder.id || uid(),
        name: folder.name,
        createdAt: folder.createdAt || new Date().toISOString()
      });
    }
  });

  incomingRecipes.forEach(recipe => {
    const folderName = incomingFolders.find(f => f.id === recipe.folderId)?.name || '';
    const targetFolder = folders.find(f => f.name.toLowerCase() === folderName.toLowerCase())
      || folders.find(f => f.id === recipe.folderId)
      || folders[0];

    if (!targetFolder) return;

    const exists = recipes.find(r =>
      r.name.toLowerCase() === String(recipe.name || '').toLowerCase() &&
      r.folderId === targetFolder.id
    );
    if (exists) return;

    recipes.push({
      id: recipe.id || uid(),
      folderId: targetFolder.id,
      name: recipe.name,
      steps: recipe.steps || '',
      ingredients: Array.isArray(recipe.ingredients) ? recipe.ingredients : [],
      createdAt: recipe.createdAt || new Date().toISOString()
    });
  });

  saveData();
  renderFolders();
  renderRecipes();
  showToast('Рецепты импортированы');
}

function importFromFile(file) {
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const data = JSON.parse(String(reader.result));
      importDataObject(data);
    } catch (error) {
      showToast('Не удалось прочитать файл');
    }
  };
  reader.readAsText(file);
}

function importFromText(text) {
  try {
    const data = JSON.parse(text);
    importDataObject(data);
  } catch (error) {
    showToast('Неверный JSON');
  }
}

/* =========================================
   EVENTS
========================================= */

function bindEvents() {
  $('addFolderBtn')?.addEventListener('click', () => openFolderDialog());
  $('folderForm')?.addEventListener('submit', saveFolderFromForm);
  $('folderSearch')?.addEventListener('input', renderFolders);

  $('backToFolders')?.addEventListener('click', () => {
    currentFolderId = null;
    renderFolders();
    showPage('foldersPage');
  });

  $('addRecipeBtn')?.addEventListener('click', () => openRecipeDialog());
  $('recipeForm')?.addEventListener('submit', saveRecipeFromForm);
  $('addIngredientBtn')?.addEventListener('click', () => createIngredientRow());

  $('confirmRecipe')?.addEventListener('click', confirmIngredients);
  $('rejectRecipe')?.addEventListener('click', () => closeDialog('checkDialog'));

  $('openDataBtn')?.addEventListener('click', () => openDialog('dataDialog'));
  $('exportDataBtn')?.addEventListener('click', exportData);
  $('importDataBtn')?.addEventListener('click', () => $('importFileInput')?.click());
  $('importFileInput')?.addEventListener('change', event => {
    importFromFile(event.target.files?.[0]);
    event.target.value = '';
  });
  $('importFromTextBtn')?.addEventListener('click', () => {
    const text = $('importTextArea')?.value.trim();
    if (!text) { showToast('Вставь JSON'); return; }
    importFromText(text);
    $('importTextArea').value = '';
    closeDialog('dataDialog');
  });

  document.addEventListener('click', event => {
    const target = event.target.closest('button');
    if (!target) return;

    if (target.dataset.openFolder) openFolder(target.dataset.openFolder);
    if (target.dataset.editFolder) openFolderDialog(target.dataset.editFolder);
    if (target.dataset.deleteFolder) deleteFolder(target.dataset.deleteFolder);

    if (target.dataset.openRecipe) openCheckDialog(target.dataset.openRecipe);
    if (target.dataset.editRecipe) openRecipeDialog(target.dataset.editRecipe);
    if (target.dataset.deleteRecipe) deleteRecipe(target.dataset.deleteRecipe);

    if (target.dataset.checkIngredient !== undefined) {
      target.classList.toggle('active');
      target.textContent = target.classList.contains('active') ? '❤️' : '🤍';
    }

    if (target.hasAttribute('data-close')) {
      const dialog = target.closest('dialog');
      if (dialog?.open) dialog.close();
    }
  });

  document.querySelectorAll('dialog').forEach(dialog => {
    dialog.addEventListener('click', event => {
      if (event.target === dialog) dialog.close();
    });
  });
}

/* =========================================
   INIT
========================================= */

function startApp() {
  loadData();
  bindEvents();
  renderFolders();

  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./service-worker.js')
      .catch(error => console.warn('Service worker:', error));
  }
}

document.addEventListener('DOMContentLoaded', startApp);