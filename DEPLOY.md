# Что деплоить на статичный хостинг

Деплойте эти пути из корня проекта:

- `index.html`
- `404.html`
- `guide/`
- `assets/`
- `content/`

## Краткая проверка перед деплоем

1. Открывается `/guide/`.
2. Загружаются статьи из `content/articles/*.md` по индексу `content/articles-index.json`.
3. Работают стили из `assets/css/styles.css` и скрипт `assets/js/app.js`.
4. Для несуществующего пути открывается `404.html` и есть переход на `/guide/`.
