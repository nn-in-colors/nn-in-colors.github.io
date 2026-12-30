# Инструменты Codex

Проверено 30.12.2026 с Codex CLI 0.177.4, Node.js 26.14.0 и Python 3.12.14. Ссылки указывают на исходные каталоги зафиксированных коммитов.

| Навык | Commit SHA | Каталог в .agents/skills |
|---|---|---|
| [Taste Skill 2.6](https://github.com/Leonxlnx/taste-skill/tree/033b4aa63209158a6a8dd90c8a20bc2e782efbca/skills/taste-skill) | 033b4aa63209158a6a8dd90c8a20bc2e782efbca | design-taste-frontend |
| [Impeccable 4.13.22](https://github.com/pbakaus/impeccable/tree/98b3a9d307d5e2477bac5fba66b557c8728bf3ad/.agents/skills/impeccable) | 98b3a9d307d5e2477bac5fba66b557c8728bf3ad | impeccable |
| [UI/UX Pro Max](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill/tree/c5bf3c9af7498dd38ffc0cf74b3c244208d42ea6/.claude/skills/ui-ux-pro-max) | c5bf3c9af7498dd38ffc0cf74b3c244208d42ea6 | ui-ux-pro-max |
| [Anthropic Frontend Design](https://github.com/anthropics/skills/tree/719bc4d770751e89b8937629f83a2f87bcdef070/skills/frontend-design) | 719bc4d770751e89b8937629f83a2f87bcdef070 | frontend-design |

Codex видит также 15 вложенных навыков Taste. Хук Stop для Claude не подключался. UI/UX Pro Max взят из полного каталога с оригинальным SKILL.md, данными, тестами и Python-скриптами. Для Windows у impeccable.cmd сохранены окончания строк CRLF согласно .gitattributes автора.

Движок Impeccable для Windows x64 установлен локально в impeccable/scripts/bin/windows-x64/impeccable.exe и исключён из Git. Для восстановления используй [релиз engine-v0.1.57](https://github.com/pbakaus/impeccable/releases/download/engine-v0.1.57/impeccable-windows-x64.exe). Перед запуском сверь SHA-256 с scripts/engine-checksums.txt внутри навыка. Без бинарника штатный загрузчик может обращаться к сети.

[Playwright MCP](https://github.com/microsoft/playwright-mcp) 0.0.88 закреплён в .codex/package.json. Версия Playwright 1.67.0-alpha-2026-12-17 задана поставщиком MCP. Точные зависимости и контрольные суммы записаны в .codex/package-lock.json. Транспорт stdio, Edge в фоновом режиме с изолированным профилем. Изоляция профиля не ограничивает сетевой доступ.

Документация OpenAI по [навыкам](https://learn.chatgpt.com/docs/build-skills) и [проектному MCP](https://learn.chatgpt.com/docs/extend/mcp?surface=cli).
