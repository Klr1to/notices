const notesContainer = document.getElementById('notes');
const tagsList = document.getElementById('tag-list');
const searchInput = document.getElementById('search__text');
const searchButton = document.querySelector('.search__button');
const newNoteButton = document.getElementById('new-note-button');

const modal = document.getElementById('note-modal');
const modalForm = document.getElementById('note-form');
const modalTitleInput = document.getElementById('note-title');
const modalTagSelect = document.getElementById('note-tag');
const modalTitle = document.getElementById('note-modal-title');
const modalCancelButton = document.getElementById('note-cancel');
const modalDeleteButton = document.getElementById('note-delete');
const createNoteButton = modalForm ? modalForm.querySelector('.modal__button--primary') : null;

const NOTES_STORAGE_KEY = 'notices.notes';
const TAGS_STORAGE_KEY = 'notices.tags';

const DEFAULT_TAGS = [
    { id: 1, title: 'Работа', color: '#ffe4e8' },
    { id: 2, title: 'Учеба', color: '#e6f9e4' },
    { id: 3, title: 'Личное', color: '#eae6ff' },
];

let notes = [];
let tags = [];
let selectedTagId = null;
let currentSearchText = '';
let lastFocusedElement = null;
let modalMode = 'create';
let editingNoteId = null;

function formatDate(date) {
    return new Intl.DateTimeFormat('ru-RU').format(date);
}

function getDefaultNotes() {
    const baseTimestamp = Date.now();
    const dateLabel = formatDate(new Date());

    return [
        { id: baseTimestamp, title: 'Доделать заметки', tagId: 1, date: dateLabel },
        { id: baseTimestamp + 1, title: 'боба', tagId: 1, date: dateLabel },
        { id: baseTimestamp + 2, title: 'биба', tagId: 1, date: dateLabel },
        { id: baseTimestamp + 3, title: 'биби', tagId: 3, date: dateLabel },
        { id: baseTimestamp + 4, title: 'бобо', tagId: 2, date: dateLabel },
    ];
}

function readFromStorage(key) {
    try {
        return localStorage.getItem(key);
    } catch (error) {
        console.warn(`Не удалось прочитать ${key} из localStorage`, error);
        return null;
    }
}

function writeToStorage(key, value) {
    try {
        localStorage.setItem(key, value);
    } catch (error) {
        console.warn(`Не удалось сохранить ${key} в localStorage`, error);
    }
}

function loadTags() {
    const stored = readFromStorage(TAGS_STORAGE_KEY);

    if (stored) {
        try {
            const parsed = JSON.parse(stored);
            if (Array.isArray(parsed)) {
                tags = parsed;
                return;
            }
        } catch (error) {
            console.warn('Не удалось прочитать теги из хранилища', error);
        }
    }

    tags = [...DEFAULT_TAGS];
    saveTags();
}

function loadNotes() {
    const stored = readFromStorage(NOTES_STORAGE_KEY);

    if (stored) {
        try {
            const parsed = JSON.parse(stored);
            if (Array.isArray(parsed)) {
                notes = parsed;
                return;
            }
        } catch (error) {
            console.warn('Не удалось прочитать заметки из хранилища', error);
        }
    }

    notes = getDefaultNotes();
    saveNotes();
}

function saveTags() {
    writeToStorage(TAGS_STORAGE_KEY, JSON.stringify(tags));
}

function saveNotes() {
    writeToStorage(NOTES_STORAGE_KEY, JSON.stringify(notes));
}

function populateTagSelect(preferredTagId) {
    if (!modalTagSelect || !createNoteButton) {
        return;
    }

    modalTagSelect.innerHTML = '';

    if (!tags.length) {
        modalTagSelect.disabled = true;
        createNoteButton.disabled = true;
        return;
    }

    tags.forEach(tag => {
        const option = document.createElement('option');
        option.value = String(tag.id);
        option.textContent = tag.title;
        modalTagSelect.appendChild(option);
    });

    modalTagSelect.disabled = false;
    createNoteButton.disabled = false;

    const fallbackId = tags[0].id;
    const hasPreferred = typeof preferredTagId === 'number' && tags.some(tag => tag.id === preferredTagId);
    modalTagSelect.value = String(hasPreferred ? preferredTagId : fallbackId);
}

function updateActiveTagUI() {
    if (!tagsList) {
        return;
    }

    const items = tagsList.querySelectorAll('.sidebar__tag-item');

    items.forEach(item => {
        const tagIdAttr = item.dataset.tagId;
        const isAll = typeof tagIdAttr === 'undefined';
        const isActive = isAll ? selectedTagId === null : Number(tagIdAttr) === selectedTagId;
        item.classList.toggle('active', isActive);
    });
}

function renderTags() {
    tagsList.querySelectorAll('.sidebar__tag-item[data-dynamic-tag="true"]').forEach(item => item.remove());

    tags.forEach(tag => {
        const tagItem = document.createElement('li');
        tagItem.className = 'sidebar__tag-item';
        tagItem.dataset.tagId = String(tag.id);
        tagItem.dataset.dynamicTag = 'true';
        tagItem.style.backgroundColor = tag.color;
        tagItem.textContent = tag.title;
        tagsList.appendChild(tagItem);
    });

    updateActiveTagUI();
    populateTagSelect(selectedTagId);
}

function renderNotes(list) {
    notesContainer.innerHTML = '';

    if (!list.length) {
        const emptyState = document.createElement('div');
        emptyState.className = 'notes__empty';
        emptyState.textContent = 'Заметок пока нет';
        notesContainer.appendChild(emptyState);
        return;
    }

    list.forEach(note => {
        const tag = tags.find(item => item.id === note.tagId);
        const badgeColor = tag ? tag.color : '#e7eaf3';
        const badgeLabel = tag ? tag.title : 'Без тега';

        const noteElement = document.createElement('article');
        noteElement.className = 'note';
        noteElement.dataset.noteId = String(note.id);
        noteElement.setAttribute('role', 'button');
        noteElement.tabIndex = 0;
        noteElement.setAttribute('aria-label', `Заметка ${note.title}`);

        const info = document.createElement('div');
        info.className = 'note__info';

        const title = document.createElement('h3');
        title.className = 'note__title';
        title.textContent = note.title;

        const time = document.createElement('time');
        time.className = 'note__date';
        time.textContent = note.date;

        const badge = document.createElement('span');
        badge.className = 'note__tag';
        badge.textContent = badgeLabel;
        badge.style.backgroundColor = badgeColor;

        info.append(title, time);
        noteElement.append(info, badge);
        notesContainer.appendChild(noteElement);
    });
}

function applyFilters() {
    const searchTerm = currentSearchText.trim().toLowerCase();

    return notes.filter(note => {
        const matchesTag = selectedTagId === null || note.tagId === selectedTagId;
        const matchesSearch = !searchTerm || note.title.toLowerCase().includes(searchTerm);
        return matchesTag && matchesSearch;
    });
}

function handleTagClick(event) {
    const tagElement = event.target.closest('.sidebar__tag-item');

    if (!tagElement || !tagsList.contains(tagElement)) {
        return;
    }

    const tagIdAttr = tagElement.dataset.tagId;
    selectedTagId = tagIdAttr ? Number(tagIdAttr) : null;

    updateActiveTagUI();
    renderNotes(applyFilters());
}

function handleSearch() {
    currentSearchText = searchInput ? searchInput.value : '';
    renderNotes(applyFilters());
}

function setModalMode(mode, note) {
    modalMode = mode;
    editingNoteId = mode === 'edit' && note ? note.id : null;

    if (modalTitle) {
        modalTitle.textContent = mode === 'edit' ? 'Редактировать заметку' : 'Новая заметка';
    }
    if (createNoteButton) {
        createNoteButton.textContent = mode === 'edit' ? 'Сохранить' : 'Создать';
    }
    if (modalDeleteButton) {
        modalDeleteButton.hidden = mode !== 'edit';
    }
}

function openModal(mode = 'create', note = null) {
    if (!modal || !modalForm) {
        return;
    }

    lastFocusedElement = document.activeElement;
    modalForm.reset();
    setModalMode(mode, note);

    const preferredTagId = mode === 'edit' && note ? note.tagId : selectedTagId;
    populateTagSelect(preferredTagId);

    if (mode === 'edit' && note && modalTitleInput) {
        modalTitleInput.value = note.title;
    }

    modal.classList.add('modal--open');
    modal.setAttribute('aria-hidden', 'false');
    document.body.classList.add('modal-open');

    if (modalTitleInput) {
        requestAnimationFrame(() => {
            modalTitleInput.focus();
        });
    }
}

function openCreateModal() {
    openModal('create');
}

function openEditModal(note) {
    openModal('edit', note);
}

function closeModal() {
    if (!modal || !modalForm) {
        return;
    }

    modal.classList.remove('modal--open');
    modal.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('modal-open');
    modalForm.reset();
    setModalMode('create');

    if (lastFocusedElement) {
        lastFocusedElement.focus();
        lastFocusedElement = null;
    }
}

function handleNoteSubmit(event) {
    event.preventDefault();

    if (!modalTitleInput || !modalTagSelect) {
        return;
    }

    const title = modalTitleInput.value.trim();
    const tagId = Number(modalTagSelect.value);

    if (!title) {
        modalTitleInput.focus();
        return;
    }

    if (modalMode === 'edit' && editingNoteId !== null) {
        const index = notes.findIndex(note => note.id === editingNoteId);

        if (index === -1) {
            closeModal();
            return;
        }

        const existingNote = notes[index];
        notes[index] = { ...existingNote, title, tagId };
    } else {
        const newNote = {
            id: Date.now(),
            title,
            tagId,
            date: formatDate(new Date()),
        };

        notes = [newNote, ...notes];
    }

    saveNotes();
    closeModal();
    renderNotes(applyFilters());
}

function handleNoteDelete() {
    if (modalMode !== 'edit' || editingNoteId === null) {
        return;
    }

    const noteExists = notes.some(note => note.id === editingNoteId);

    if (!noteExists) {
        closeModal();
        return;
    }

    const shouldDelete = confirm('Удалить заметку?');

    if (!shouldDelete) {
        return;
    }

    notes = notes.filter(note => note.id !== editingNoteId);
    saveNotes();
    closeModal();
    renderNotes(applyFilters());
}

function handleNoteClick(event) {
    const noteElement = event.target.closest('.note');

    if (!noteElement || !notesContainer.contains(noteElement)) {
        return;
    }

    const noteId = Number(noteElement.dataset.noteId);
    const note = notes.find(item => item.id === noteId);

    if (!note) {
        return;
    }

    openEditModal(note);
}

function handleNoteKeydown(event) {
    if (event.key !== 'Enter' && event.key !== ' ') {
        return;
    }

    const noteElement = event.target.closest('.note');

    if (!noteElement || !notesContainer.contains(noteElement)) {
        return;
    }

    event.preventDefault();
    const noteId = Number(noteElement.dataset.noteId);
    const note = notes.find(item => item.id === noteId);

    if (!note) {
        return;
    }

    openEditModal(note);
}

function handleKeydown(event) {
    if (event.key === 'Escape' && modal && modal.classList.contains('modal--open')) {
        closeModal();
    }
}

function init() {
    loadTags();
    loadNotes();

    renderTags();
    renderNotes(applyFilters());

    if (tagsList) {
        tagsList.addEventListener('click', handleTagClick);
    }
    if (searchInput) {
        searchInput.addEventListener('input', handleSearch);
    }
    if (searchButton) {
        searchButton.addEventListener('click', handleSearch);
    }
    if (newNoteButton) {
        newNoteButton.addEventListener('click', openCreateModal);
    }
    if (modalCancelButton) {
        modalCancelButton.addEventListener('click', closeModal);
    }
    if (modalDeleteButton) {
        modalDeleteButton.addEventListener('click', handleNoteDelete);
    }
    if (modal) {
        modal.addEventListener('click', event => {
            if (event.target.dataset.modalDismiss !== undefined) {
                closeModal();
            }
        });
    }
    if (modalForm) {
        modalForm.addEventListener('submit', handleNoteSubmit);
    }
    if (notesContainer) {
        notesContainer.addEventListener('click', handleNoteClick);
        notesContainer.addEventListener('keydown', handleNoteKeydown);
    }

    document.addEventListener('keydown', handleKeydown);
}

init();
