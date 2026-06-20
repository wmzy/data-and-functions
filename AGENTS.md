# Agent 编程范式指南

> **适用范围**：本仓库及用户委托的一切编程任务（除非用户明确要求例外）。
>
> **完整版来源**：本文档为各 Agent 的权威约束。Cursor 通过 `.cursor/rules/` 引用；其它 Agent 请直接读取本文件或将其加入系统提示。

---

## 核心模型

```
纯数据（DTO） + 模块级函数（export） = 行为
```

- **数据**只承载状态（字段、标签、ID）。
- **函数**只承载行为（`export function doThing(ctx, ...)`）。
- **第一个参数是上下文（context）**：代表操作目标，**允许原地修改**；函数内可包含合理副作用（I/O、日志等）。
- **调用方式**：`sayHello(baz)` —— **禁止** `baz.sayHello()`。

这是默认范式，称为 **第三种范式**（数据与函数分离的函数式结构）。

---

## 必须遵守

### 1. 模块结构（可 tree-shake）

- 每个能力对应一个 **模块顶层** `export function`。
- 数据构造器放在同模块，或相邻的 `types` / `create` 模块。
- 模块尽量无副作用；适用时在 `package.json` 设 `"sideEffects": false`。

```typescript
// ✅ 正确
export type Baz = { name: string };

export function createBaz(name: string): Baz {
  return { name };
}

export function sayHello(baz: Baz): void {
  console.log(`Hello, my name is ${baz.name}`);
}

export function changeName(baz: Baz, name: string): void {
  baz.name = name;
}
```

### 2. 数据即纯类型

- 用 `type` 描述数据结构（不用 `interface`，不用 `enum`）。
- 上下文对象的字段按需可变；变体标签字段可用 `readonly`。
- 变体用判别标签：`{ readonly _tag: 'ok'; value: T }`。

### 3. 受控创建

- 所有类型化数据 **必须** 通过所属模块的 `create*` / `make*` 创建。
- **不变量**（校验、规范化、默认值）只在构造器内 enforce。
- **禁止** export 内部的 WeakMap / Symbol 键。

### 4. 封装（需要时）

- 优先用 **模块级 WeakMap**；其次用 **模块级 Symbol**。
- 访问私有状态的函数 **不 export**，仅留在同模块内。
- **禁止** export `getPrivateData` 或任何私有数据泄漏点。

```typescript
const internals = new WeakMap<Baz, { secret: string }>();

export function createBaz(name: string): Baz {
  const baz: Baz = { name };
  internals.set(baz, { secret: name });
  return baz;
}

function getSecret(baz: Baz): string {
  return internals.get(baz)!.secret;
}
```

### 5. 状态变更与副作用

- **第一个参数（上下文）允许原地修改**，这是默认且推荐的做法。
- 变换函数通常返回 `void`；若需链式调用或传递新上下文，可返回上下文本身或新对象，但 **不强制** 不可变。
- 副作用（I/O、网络、日志等）放在操作上下文的函数内即可；保持模块边界清晰，避免在数据构造器之外散落隐式副作用。
- 仅在需要值语义（按副本传递、时间旅行调试、跨线程共享等）时，再主动采用返回新对象的不可变风格。

### 6. 多态与错误

- 用 **标签联合（tagged union）** + **分发函数**（`match`、handler 表）。
- 领域逻辑 **禁止** `class`、`extends`、`instanceof`、prototype 链。
- 错误用标签值或 `Result` 风格返回；能用返回类型表达失败时避免 `throw`。

```typescript
type Shape =
  | { readonly _tag: 'circle'; radius: number }
  | { readonly _tag: 'rect'; w: number; h: number };

export function area(shape: Shape): number {
  if (shape._tag === 'circle') return Math.PI * shape.radius ** 2;
  return shape.w * shape.h;
}
```

### 7. 生命周期与资源

- 资源 = 数据 + 显式函数：`connect()`、`query(conn, sql)`、`close(conn)`。
- **禁止** 在资源句柄上挂方法。

### 8. 框架边界

- UI / ORM / DI 等强制要求 class 或 `obj.method()` 时，只写 **薄适配层**。
- **核心领域逻辑** 保持 data + functions，与框架无关，便于移植（C / Rust / Go）。

---

## 禁止事项

| 模式 | 原因 |
|------|------|
| `class` / `new` / `this` | OOP 实体模型 |
| 工厂返回 `{ method() {} }` | 行为挂在对象上 |
| `obj.method()` 调用风格 | 数据与行为耦合 |
| export 私有 getter | 破坏封装 |
| 深层 `extends` 继承 | 用标签联合 + 组合替代 |
| 闭包捕获可变状态并挂在返回对象上 | 改用模块内 WeakMap |
| 多个行为捆在一个 export 里 | 损害 tree-shaking |

```typescript
// ❌ 错误 — class
class Foo { sayHello() {} }

// ❌ 错误 — 对象方法
function createBar(name: string) {
  return { name, sayHello() {} };
}

// ❌ 错误 — 方法调用
bar.sayHello();
```

---

## 重构遗留代码

接触现有 class / 工厂代码时：

1. 抽出数据形状为 `type`。
2. 每个方法改为 `export function`，上下文作第一个参数。
3. `changeX(ctx, ...)` 直接修改上下文，或按需返回新上下文；不强制不可变。
4. 继承层次折叠为标签联合。
5. 框架适配层最后处理；不改无关模块。

---

## 完成前自检清单

- [ ] 领域逻辑无 `class`、`extends`、`new`？
- [ ] 无 `obj.method()`，只有 `function(data, ...)`？
- [ ] 行为均为具名 export（可 tree-shake）？
- [ ] 数据为 plain `type`？
- [ ] 创建走 `create*`，不变量在构造器内？
- [ ] 私有状态用模块 WeakMap/Symbol（未 export）？
- [ ] 第一个参数作上下文，原地修改是否清晰、副作用是否在函数内可控？
- [ ] 变体用 `_tag` + 函数，不用 `instanceof`？
- [ ] 核心逻辑无框架专用 class 模式？

---

## 例外

仅在以下情况可偏离：

1. **用户明确要求**；
2. **第三方 API 强制**（如遗留 React class 组件）。

偏离时：适配层最小化，领域逻辑仍保持 data + functions，并在回复中说明例外原因。

---

## 各 Agent 接入方式

| Agent / 工具 | 接入方法 |
|--------------|----------|
| **Cursor** | 已配置 `.cursor/rules/functional-data-and-functions.mdc`（`alwaysApply: true`） |
| **Claude Code / Claude** | 将本文件内容加入 `CLAUDE.md`，或项目根 `CLAUDE.md` 写 `见 AGENTS.md` |
| **GitHub Copilot** | 在 `.github/copilot-instructions.md` 中 `@include` 或粘贴核心约束 |
| **Windsurf** | 复制到 `.windsurfrules` 或 Cascade 规则 |
| **通义 / 文心 / 豆包等** | 将「核心模型 + 必须遵守 + 禁止事项 + 自检清单」放入自定义系统提示或项目说明 |
| **全局生效** | 复制本文件到各项目的 `AGENTS.md`，或放入用户级 Agent 配置目录 |

**维护原则**：以本文件为单一事实来源；其它 Agent 配置文件仅做引用，避免多份内容漂移。
