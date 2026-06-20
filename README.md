# 数据与函数分离：回归最本质的编程范式

> 同样的需求——存一个名字、打个招呼、改个名字——JavaScript 至少有三种写法。它们看起来等价，工程上却走向不同的模块图、打包体积和跨语言移植成本。本文介绍第三种：**纯数据 + 模块级函数**，以及为什么值得把它当作默认范式。

## 从一个 `sayHello` 说起

假设我们要实现一个极简的「人」。同一需求，三种模块形状：

```typescript
// ── 1. 类式 OOP ──────────────────────────────────────
export class Person {
  name: string;

  constructor(name: string) {
    this.name = name;
  }

  sayHello(): void {
    console.log(`Hello, my name is ${this.name}`);
  }

  changeName(name: string): void {
    this.name = name;
  }
}

// 调用：person.sayHello()
```

```typescript
// ── 2. 工厂函数（对象组合）────────────────────────────
export function createPerson(name: string) {
  return {
    name,
    sayHello() {
      console.log(`Hello, my name is ${this.name}`);
    },
    changeName(next: string) {
      this.name = next;
    },
  };
}

// 调用：person.sayHello()
```

```typescript
// ── 3. 数据 + 函数（本文倡导）──────────────────────────
export type Person = { name: string };

export function createPerson(name: string): Person {
  return { name };
}

export function sayHello(person: Person): void {
  console.log(`Hello, my name is ${person.name}`);
}

export function changeName(person: Person, name: string): void {
  person.name = name;
}

// 调用：sayHello(person)
```

三种写法都能跑。差别不在「能不能实现」，而在 **你把行为放在哪里、模块如何切分、打包器能否删掉没用到的代码、核心逻辑能否无痛搬到 C/Rust**。

---

## 三种范式，三个名字

| 写法 | 名称 | 调用方式 |
|------|------|----------|
| `class Person` | 类式面向对象 | `person.sayHello()` |
| `createPerson()` 返回带方法的对象 | 工厂函数 / 对象组合 | `person.sayHello()` |
| `createPerson()` + 独立 `export function` | **数据与函数分离** | `sayHello(person)` |

第三种常被归入「函数式」，但它不必是教科书里的 **纯函数式**（immutable、无副作用）。更准确的描述是：

> **数据承载状态，函数承载行为；二者在模块边界分离，通过 `fn(ctx, ...)` 协作。**

第一个参数 `ctx` 是 **上下文**：允许原地修改，也可以包含 I/O 等副作用。范式约束的是 **结构**，不是 **纯度**。

---

## 它们并不能随意互换

初学时容易以为：「都是打招呼，选哪种语法而已。」但在真实工程里，三种写法优化的是 **不同层面** 的问题。

### 第三种在编译期模块图上的优势：Tree-shaking

第三种把整个能力拆成顶层具名导出：

```typescript
// person.ts
export type Person = { name: string };

export function createPerson(name: string): Person {
  return { name };
}

export function sayHello(person: Person): void {
  console.log(`Hello, my name is ${person.name}`);
}

export function changeName(person: Person, name: string): void {
  person.name = name;
}
```

消费者只引入用到的能力：

```typescript
import { createPerson, sayHello } from './person';

const person = createPerson('Alice');
sayHello(person);
```

打包器（Rollup、esbuild、Webpack 等）做 ESM 静态分析时，可以断定 `changeName` 从未被引用，从而在无副作用的模块里 **整块删除**。

**类** 呢？你 `import` 的是 `Person` 这个类，方法挂在 `prototype` 上，和类定义一体，**无法可靠地按方法粒度摇树**。

**工厂** 呢？`createPerson` 函数体内写死了返回对象上的所有方法，没有顶层 `export function`，打包器 **无法** 从 `import { createPerson }` 推断「调用方只会用到 `sayHello`」。

前两种要想获得同等能力，必须在模块边界 **拆成顶层 export 的函数**——那本质上就是在向第三种靠拢。

### 第三种在跨语言移植上的优势

C 语言的母语模型是：

```c
typedef struct {
  char *name;
} Person;

void person_say_hello(Person *person);
void person_change_name(Person *person, const char *name);
```

第三种与 `struct + procedure` **几乎机械对应**。类要模拟 vtable，工厂闭包要变成 `void *ctx` + 函数指针——都是额外的范式翻译成本。

若你的核心逻辑将来可能进 **FFI、原生扩展、嵌入式、共享库**，第三种在 **转写** 上优势明显。当然，字符串内存、错误码等运行时差异仍在，但不必先拆掉一层 OOP 再出发。

---

## 「前两种有独占能力」？在真实项目里大多能补上

常见论据是：类/工厂有 **封装、多态、对象身份**，第三种做不到。

在 JavaScript 里，这些往往可以用 **模块边界** 补上，而不必回到 `class`：

**封装** — 模块级 WeakMap，私有访问器留在模块内、不 export：

```typescript
export type Person = { name: string };

type PersonInternals = { displayId: string };

const internals = new WeakMap<Person, PersonInternals>();

export function createPerson(name: string): Person {
  const person: Person = { name };
  internals.set(person, { displayId: crypto.randomUUID() });
  return person;
}

function getDisplayId(person: Person): string {
  return internals.get(person)!.displayId;
}
```

外部模块拿不到 `internals`，和 `class #private` 一样是 **硬边界**。

**多态** — 标签联合 + 分发函数，比 `instanceof` 更利于 tree-shake：

```typescript
type Shape =
  | { readonly _tag: 'circle'; radius: number }
  | { readonly _tag: 'rect'; width: number; height: number };

export function area(shape: Shape): number {
  switch (shape._tag) {
    case 'circle':
      return Math.PI * shape.radius ** 2;
    case 'rect':
      return shape.width * shape.height;
  }
}
```

**错误** — tagged error 或 `Result`，不必 `extends Error`：

```typescript
type ParseError = { readonly _tag: 'ParseError'; message: string };
type Result<T> = { readonly _tag: 'ok'; value: T } | ParseError;

export function parse(input: string): Result<number> {
  const value = Number(input);
  return Number.isNaN(value)
    ? { _tag: 'ParseError', message: `invalid number: ${input}` }
    : { _tag: 'ok', value };
}
```

**对象身份** — `createPerson()` 返回的仍是对象，`a !== b` 天然成立。

筛掉「语法糖」和「生态惯性」之后，前两种真正难以无损对齐的，主要是 **你把 cohesion 放在对象引用上，还是放在模块 export 上**——这正是 tree-shaking 所关心的分界。

---

## 第三种不强制不可变

一种误解是：函数式 = 每次 `changeName` 都 `return { ...person, name }`。

在大多数业务里，**第一个参数作为可变的上下文** 更直接：

```typescript
export function changeName(person: Person, name: string): void {
  person.name = name;
}
```

这仍然是第三种：**行为不在 `person` 上，而在模块函数里**；`person` 没有 `sayHello` 方法，调用方依赖的是 `import { sayHello, changeName }`。

不可变是 **可选策略**（调试、时间旅行、值语义传递），不是范式的入场券。把「纯度」和「结构」拆开，第三种才好在日常工程里贯彻。

---

## 与前两种的清晰分界

| 维度 | 类 / 工厂 | 数据 + 函数 |
|------|-----------|-------------|
| 行为位置 | 实例 / 对象上 | 模块 export |
| 调用 | `obj.method()` | `fn(ctx, ...)` |
| Tree-shake | 需拆 export 才接近 | 原生支持 |
| 转 C / Rust / Go | 需先还原成 struct + fn | 近乎直接对应 |
| 封装 | `#` / 闭包 / WeakMap 均可 | WeakMap + 受控 `create*` |
| 默认变更风格 | 常是原地改 | **上下文允许原地改** |

**禁止的不是 mutation，而是 `obj.method()` 这种把行为绑在引用上的形状。**

---

## 如何落地：模块约定

一套可交给团队或 AI Agent 执行的约定：

1. **每个能力** 一个顶层 `export function`。
2. **数据** 用 `type` 描述；经 `create*` / `make*` 创建，不变量只在构造器里 enforce。
3. **第一个参数是上下文**；可原地修改，副作用写在函数内，边界清晰即可。
4. **需要隐私** 时用模块级 WeakMap，不 export 私有访问器。
5. **变体与错误** 用 `_tag` + 分发，避免 `extends` / `instanceof`。
6. **框架**（React、ORM 等）若强制 class，只写 **薄适配层**；核心保持 data + functions。

重构遗留代码时：

1. 抽出 `type`；
2. 方法 → `export function`，上下文作第一参数；
3. 继承 → 标签联合；
4. 适配层最后动。

---

## 实战：与 React Hooks 搭配 —— 以 `@native-router/react` 为例

> 本节对应仓库：[@native-router/react](https://github.com/native-router/react)

数据 + 函数与 React 并不冲突。React 从 class 组件到 hooks 的演进本身就是 **状态提取到数据、行为提取到函数** 的过程。一份遵循此范式的路由库展示了两层如何分工：

### 架构：两层分离

**`@native-router/core`** — 纯数据 + 函数层，零 React 依赖：

```typescript
// 路由实例 = 纯数据 —— 无方法、无可调用
type RouterInstance<R, V> = {
  routes: R[];
  baseUrl: string;
  history: History;
  viewStack: V[];
  locationStack: Location[];
  resolveView: ResolveView<R, V>;
};

// 所有行为 = 顶层函数，第一个参数是 router
import { create, match, resolve, commit, navigate, listen,
         getCurrentView, createHref, cancel, go, back, forward } from '@native-router/core';

navigate(router, '/users');
listen(router, onViewChange);
cancel(router);
```

`RouterInstance` 的值仅被写入字段、被函数读取。没有 `router.navigate()`、没有 `router.cancel()`。

**`@native-router/react`** — React 适配层，仅 4 个组件 + 4 个 hook，总源码约 240 行：

```typescript
// 组件 — 只做三件事：把 router 放进 Context、订阅视图变更、渲染子
function Router({ router, children }) {
  const [view, setView] = useState(getCurrentView(router));
  useEffect(() => listen(router, setView), [router]);
  return <RouterContext value={router}>{children}</RouterContext>;
}

// 事件处理 — 直接调用 core 函数，无中间层
function Link({ to, ...rest }) {
  const router = useRouter();
  function handleClick(e) {
    e.preventDefault();
    navigate(router, to);
  }
  return <a href={createHref(router, to)} onClick={handleClick} />;
}

// 同样：
function PrefetchLink({ to, ...rest }) {
  const router = useRouter();
  // 调用 resolve(router, loc) 预取、commit(router, promise, loc) 提交
}

// 组件内直接 cancel — 无需 dispatch 或 action creator
function Loading() {
  const router = useRouter();
  return <button onClick={() => cancel(router)}>Cancel</button>;
}
```

`Link` 里 `navigate(router, to)` 的写法，与 `sayHello(person)` 完全同构。

### 四种核心合作模式

| 模式 | React 侧怎么做的 | Core 侧怎么做的 |
|------|-----------------|-----------------|
| **依赖注入** | `RouterContext` 持有纯对象，`useRouter()` = `useContext(RouterContext)` | `RouterInstance` 不加 wrapper |
| **状态 → 渲染** | `useState(getCurrentView(router))` + `useEffect(() => listen(router, setView), [])` | `getCurrentView()` 读 `viewStack` |
| **事件处理** | `onClick={() => navigate(router, to)}` | `navigate()` 改内部 history/viewStack |
| **生命周期** | `useEffect` 注册/注销订阅，`useMemo` 构造值 | 纯函数、无生命周期概念 |

### 多态如何跨层工作

Route 配置中的 `data` 和 `component` 是函数，接收 `Context` 这个纯数据对象：

```typescript
type Route = {
  path?: string;
  data?: (ctx: Context) => any | Promise<any>;
  component?: (ctx: Context) => ComponentType;
};

// Context 也是纯数据
type Context = {
  matched: Matched[];
  index: number;
  router: RouterInstance;
  location: Location;
  params: Record<string, string>;
};

// 下游在组件或 hook 里消费：
function UserProfile() {
  const { params } = useMatched();
  const data = useData();
  // ...
}
```

钩子函数本身也是 `export function` — `useMatched()` 和 `useData()` 并未挂载在某个「对象」上。

### 边界测试：更换框架只需重写适配层

如果从 React 迁移到 Solid，只需：

- 把 `useContext` 改成 Solid 的 `useContext`
- 把 `useState + useEffect` 换成 Solid 的 `createSignal + createEffect`
- 把 `useMemo` 换成 `createMemo`

Core 的 24 个 `export function` — `navigate`, `resolve`, `match`, `commit`, `listen`, `cancel` …——一个字不动。

这正是第 8 条约定「核心保持 data + functions，框架只写薄适配层」的落地检验：**你能否不碰领域逻辑就切换框架？**

---

## 适合谁

**特别适合：**

- 重视打包体积、按需加载的库和前端应用；
- 核心逻辑需要与 C/Rust/Go 共享或 FFI；
- 希望模块 API 清晰、可测试、可 tree-shake；
- 用 AI Agent 生成代码，需要 **简单、可静态分析的约束**。

**需要克制：**

- 不要在同一领域模型上混用 `person.sayHello()` 和 `sayHello(person)`，否则读者要 constantly 切换心智模型；
- 不要把「数据 + 函数」写成「到处散落的工具函数」——**`create*` 与模块边界** 负责 cohesion，export 函数负责 capability。

---

## 结语

JavaScript 是多范式语言，class 和工厂函数都有正当位置。但若你正在设计 **可摇树、可移植、可交给 Agent 贯彻** 的模块结构，**数据与函数分离** 值得成为默认——不是因为它在语法上最炫，而是因为它与 **ESM 模块图** 和 **struct + procedure** 这两套基础设施同构。

范式之争，到头来往往是 **你把复杂度放在编译期还是运行时、放在模块里还是对象上**。第三种选的是模块。

---

## 延伸阅读

- 示例代码与三种写法对照：本仓库 `main.js`
- Agent / 团队约束全文：本仓库 `AGENTS.md`
- OOP 模式完整对照参考：`docs/oop-mapping-guide.md`
