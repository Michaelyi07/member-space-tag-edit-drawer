# VERIFICATION.md — 验证记录（真实命令与原始输出）

环境：Windows 10（Git Bash）· Node v22.22.2 · npm 10.9.7 · TypeScript 5.9.3 · Vite 5.4.21 · Vitest 2.1.9 · tdesign-react 1.13.4 · @testing-library/react 16.3.0
执行日期：2026-12-04（本机实际运行并粘贴原始输出）

## 1. 版本确认

```
$ node --version
v22.22.2
$ npm --version
10.9.7
$ npx tsc --version
Version 5.9.3
```

（依赖精确版本见 package-lock.json；`node_modules/tdesign-react/package.json` version=1.13.4）

## 2. 单元测试（npm test = vitest run）

```
$ npx vitest run

 ✓ tests/AliasInput.test.tsx (6 tests) 421ms
   ✓ AliasInput > adds an alias on Enter and reports the new list
   ✓ AliasInput > blocks adding past 15 aliases (Enter is a no-op with inline warning)
   ✓ AliasInput > rejects duplicates
   ✓ AliasInput > rejects blank entries
   ✓ AliasInput > rejects an alias longer than 20 characters
   ✓ AliasInput > counter is reactive: removing an item re-enables adding immediately
 ✓ tests/TagEditDrawer.test.tsx (18 tests) 2300ms
   ✓ isCodeLocked > create mode is never locked; edit locks only after the tag takes effect
   ✓ AC1: 编码在标签生效后不可编辑 > create mode keeps the code editable
   ✓ AC1: 编码在标签生效后不可编辑 > draft tag in edit mode keeps the code editable
   ✓ AC1: 编码在标签生效后不可编辑 > effective (active) tag renders the code read-only with an explanatory hint
   ✓ AC1: 编码在标签生效后不可编辑 > a locked tag never sends `code` on save, so a stale client cannot overwrite it
   ✓ AC1: 编码在标签生效后不可编辑 > an unlocked tag does send `code` on save
   ✓ AC1: 编码在标签生效后不可编辑 > edit-mode save payload carries parentTagId, sortValue and aliases from the loaded tag
   ✓ AC2: 别名超过 15 个时前端阻止添加 > Enter at 15 aliases is a no-op with an inline warning and a 15/15 counter
   ✓ AC3: 保存后根据接口返回显示「已提交复核」或「已生效」 > a review (proposal id) response shows 「已提交复核」 with the review queue link
   ✓ AC3: 保存后根据接口返回显示「已提交复核」或「已生效」 > a direct-activation response shows 「已生效」 without a review link
   ✓ AC3: 保存后根据接口返回显示「已提交复核」或「已生效」 > a validation-error response re-opens the drawer with field errors kept
   ✓ AC3: 保存后根据接口返回显示「已提交复核」或「已生效」 > a network failure during save shows the error state and preserves the edited values
   ✓ 保存前前端校验 > empty name blocks the save (no API call)
   ✓ 保存前前端校验 > empty code in create mode blocks the save (no API call)
   ✓ 保存前前端校验 > blocks saving a definition over 200 characters (guard against oversized existing data; the textarea maxlength=200 already prevents typing one in)
   ✓ 保存前前端校验 > definition at exactly 200 characters passes
   ✓ 引用数与最近 5 条变更历史 > shows the reference count and only the latest 5 of 7 history entries
   ✓ 引用数与最近 5 条变更历史 > create mode shows no meta block (nothing to reference yet)

 Test Files  2 passed (2)
      Tests  24 passed (24)
   Duration  44.92s
```

## 3. 类型检查（npm run typecheck）

```
$ npx tsc --noEmit
（无输出，exit code 0）
```

## 4. 生产构建（npm run build）

```
$ npx vite build
vite v5.4.21 building for production...
transforming...
✓ 3899 modules transformed.
rendering chunks...
computing gzip size...
dist/demo/index.html              0.41 kB │ gzip:   0.28 kB
dist/assets/index-Do0ZZWUv.css  128.05 kB │ gzip:  13.56 kB
dist/assets/index-fFqOnQFR.js   388.76 kB │ gzip: 124.09 kB
✓ built in 47.78s
```

## 5. Playwright 截图（真实浏览器运行）

`vite preview` 服务 dist 构建产物后运行 `node scripts/screenshot.mjs`（BASE_URL 默认指向本地 vite preview 服务；chromium，headless，1280x800）：

```
$ node scripts/screenshot.mjs
saved 01-create-code-editable.png
saved 02-active-code-locked.png
saved 03-alias-cap-15.png
saved 04-prompt-review.png
saved 05-prompt-active.png
```

5 张截图均在 `screenshots/`：
- 01 新建标签：编码可编辑
- 02 生效标签：编码置灰只读 + 「生效后编码只读」提示
- 03 别名 15/15 上限 + 「已达 15 个上限，删除后可继续添加」
- 04 保存后「已提交复核」+ 查看复核队列链接
- 05 保存后「已生效」

## 6. 验收标准逐条核对

| AC | 对应测试（上列编号） | 截图 | 结果 |
|---|---|---|---|
| 1. 编码在标签生效后不可编辑 | AC1 组 5 条 | 02 | 通过 |
| 2. 别名超过 15 个时前端阻止添加 | AC2 + AliasInput 6 条 | 03 | 通过 |
| 3. 保存后根据接口返回显示「已提交复核」或「已生效」 | AC3 组 4 条 | 04 / 05 | 通过 |
