# Site memory

<!-- site-memory/1 -->

What this site's agents (the engineer, its repairs, the designer and the maker) decided and learned, so a mistake fixed once stays fixed.
Every build, repair and design run reads it first. It is your file: edit, add or delete any line, and add sections of your own.
One line per entry: `- date · what — why: reason (from where)`.
An owner decision that relays your words reads `- date · intent — owner's words: "…" — examples, not rules: … — why: …`: your words kept verbatim, the intent in one sentence, and what you named only as an example.

## Owner decisions
_(none yet)_

## Never do
_(none yet)_

## Product decisions
- 2026-12-29 · 设计方向"双栏讲义学习簿"：冷纸面 #EFF3F6 / 深青绿 #0B6B57 / 荧光琥珀 #E8A317（琥珀只做生词高亮），Gantari + Hanken Grotesk，签名母题为双栏对照句子行与荧光笔生词划线；免费讲义全部在访客浏览器完成、不上传，云端 AI 讲解只属付费档。 — why: 与头部竞品（纯文本转储、需装扩展）区分：我们卖"学得下去的讲义"；颜色与字体避开近站已用的深炭纸面与 amber 系模板脸。 (from run_c4a3c48d-01c-design)

## Open issues
- 2026-12-29 · QA finding route-9 (CJK item titles "词 — the word" / "原句 — the original sentence" / "时间戳 — the timestamp" in content/youtube-subtitles-vocabulary-list.json) targets the vocabulary-list page that exists only on commit f31 — why: grep showed no 词/原句/时间戳 in this tree; git log --all -- content/youtube-subtitles-vocabulary-list.json shows only f31e617; merge-base(f31e617, HEAD) = HEAD, so it is a sibling/newer lineage, not this run's. The three titles must be edited to "Word — the word",  (from run_72b20f01-cca)

## Lessons
_(none yet)_
