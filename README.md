# Tag Edit Drawer

标签编辑抽屉组件：React 18 + TypeScript + TDesign，含 mock API 层、单元测试（Vitest）与 Playwright 截图。

## 功能范围

- 字段：名称、编码（**新建时可填、生效后只读**）、上级标签选择器、定义（≤200 字）、别名标签输入（回车添加，最多 15 个）、排序值
- 保存前前端校验（名称/编码必填、定义 ≤200 字、排序值数字）
- 显示该标签的**引用数**与**最近 5 条变更历史**
- 保存后提示严格由接口返回决定：返回 proposal id → **「已提交复核」**（附复核队列链接）；直接生效 → **「已生效」**；前端不猜测权限与模式
- 生效后保存的 payload **不含 `code` 字段**（服务端不可被旧客户端覆盖）
- 校验错误响应：抽屉保持打开、字段错误保留；网络失败：错误态且已编辑值不丢

## 运行与测试

```bash
npm install
npm test          # vitest run — 24 tests
npm run typecheck # tsc --noEmit
npm run build     # vite build
npm run screenshots  # 可选：需先 build + vite preview，并可用 CHROME_PATH 指定浏览器
```

实测环境：Windows 10 (bash) / Node v22.22.2 / npm 10.9.7 / TypeScript 5.x / Vite 5.4.21 / Vitest 2.1.9 / tdesign-react 1.x。真实命令与原始输出见 `VERIFICATION.md`。

## 对接点（mock → 真实接口）

组件只依赖 `src/api/mockApi.ts` 的三个函数与 `src/api/types.ts` 的类型；替换函数体即可接入真实后端，组件代码零改动：

| mock 函数 | 真实端点 |
|---|---|
| `fetchTagDetail(id)` | `GET /api/v1/taxonomy/tags/{id}` |
| `fetchParentTagOptions()` | `GET /api/v1/taxonomy/tags?selectable=1` |
| `saveTag(payload)` | `POST /api/v1/taxonomy/tags`（新建）/ `PUT /api/v1/taxonomy/tags/{id}`（更新） |

保存响应契约（`SaveTagResponse`）：

```ts
| { ok: true; result: 'review'; proposalId: string }     // -> 「已提交复核」
| { ok: true; result: 'active'; tag: { id; status } }    // -> 「已生效」
| { ok: false; error: { code; fieldErrors? } }           // -> 抽屉保持打开，字段错误保留
```

## 目录结构

```
src/components/TagEditDrawer.tsx   抽屉主组件（字段/校验/保存流程/提示）
src/components/AliasInput.tsx      别名输入（回车添加、15 上限、重复/空白/超长拒绝）
src/api/types.ts                   类型契约
src/api/mockApi.ts                 mock API 层（对接点见上表）
src/styles.css                     抽屉样式
tests/                             Vitest + @testing-library/react 单测（24 条）
demo/                              截图用演示页（vite 构建入口）
scripts/screenshot.mjs             Playwright 截图脚本
screenshots/                       真实截图（5 张）
VERIFICATION.md                    验证记录（真实命令与原始输出）
```

## 验收标准对照

| 验收标准 | 实现 | 证据 |
|---|---|---|
| 1. 编码在标签生效后不可编辑 | `isCodeLocked`：生效/合并/废弃态禁用编码框+提示；锁定态保存不含 `code` | `tests/TagEditDrawer.test.tsx` AC1 组 5 条；`screenshots/02-active-code-locked.png` |
| 2. 别名超过 15 个时前端阻止添加 | 15 个时回车 no-op + 行内警示 + 15/15 计数；重复/空白/超 20 字符拒绝；删除后立即恢复 | AC2 测试；`tests/AliasInput.test.tsx` 6 条；`screenshots/03-alias-cap-15.png` |
| 3. 保存后根据接口返回显示「已提交复核」或「已生效」 | 响应驱动提示，双形态 stub 测试；另覆盖校验错误与网络失败 | AC3 组 4 条测试；`screenshots/04-prompt-review.png`、`05-prompt-active.png` |

所有数据均为虚构演示数据。修订范围：1 轮。
