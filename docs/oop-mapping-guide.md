# OOP → 数据 + 函数 模式映射参考

> 将 OOP 中常见写法一一对照到"数据与函数分离"范式的对应形式。
>
> 每条包含：OOP 原写法、范式等价形式、关键差异。

---

## 目录

- [基础结构](#基础结构)
- [封装体系](#封装体系)
- [多态体系](#多态体系)
- [创建模式](#创建模式)
- [行为模式](#行为模式)
- [资源与生命周期](#资源与生命周期)
- [错误处理](#错误处理)
- [语言特性映射](#语言特性映射)
- [附录：快速查找表](#附录快速查找表)

---

## 基础结构

### 1. 实例方法 → 顶层函数
> **场景**：你在开发一个购物车模块，产品列表页只需要 `addItem` 功能，结算页才需要 `getTotal` / `checkout`。不同视图关心的购物车能力不同。


```typescript
// ── OOP ──
class Person {
  constructor(public name: string) {}
  sayHello() { console.log(`Hi, I'm ${this.name}`); }
  changeName(name: string) { this.name = name; }
}
// 调用：alice.sayHello()

// ── 数据 + 函数 ──
type Person = { name: string };
function createPerson(name: string): Person {
  return { name };
}
// 每个方法独立顶层 export
export function sayHello(person: Person): void {
  console.log(`Hi, I'm ${person.name}`);
}
export function changeName(person: Person, name: string): void {
  person.name = name;
}
// 调用：sayHello(alice)
```

| 差异 | 说明 |
|------|------|
| 调用风格 | `obj.method()` → `fn(obj, ...)` |
| 绑定 | `this` 隐式 → 第一参数显式 |
| Tree-shake | 方法随类一起 → 可函数粒度独立摇树 |

---

### 2. 构造器 → create 函数
> **场景**：你在构建一个用户注册模块，需要在创建用户时自动生成 ID、记录创建时间，并在邮箱格式无效时拒绝创建。构造器到 create 函数的迁移让这些不变量变得显式可控。


```typescript
// ── OOP ──
class User {
  id: string;
  createdAt: Date;
  constructor(
    public name: string,
    public email: string
  ) {
    this.id = crypto.randomUUID();
    this.createdAt = new Date();
  }
}

// ── 数据 + 函数 ──
type User = {
  name: string;
  email: string;
  id: string;
  createdAt: Date;
};

export function createUser(name: string, email: string): User {
  return {
    name,
    email,
    id: crypto.randomUUID(),
    createdAt: new Date()
  };
}
```

| 差异 | 说明 |
|------|------|
| 不变量位置 | 构造器隐式执行 → `create*` 函数显式 enforce |
| 返回类型 | 总是实例 → 返回 plain object |
| 校验 | `throw` 在构造器 → 可在 `create*` 内返回 `Result` |

---

### 3. 静态方法 → 模块级函数
> **场景**：你在开发一个数学工具库，需要 `add`、`multiply`、`pow` 等运算函数。OOP 风格下必须通过 `MathUtils.add()` 调用，但数据+函数范式下可以直接 `import { add } from './math'`，无需引入整个类。


```typescript
// ── OOP ──
class MathUtils {
  static add(a: number, b: number) { return a + b; }
  static multiply(a: number, b: number) { return a * b; }
}
MathUtils.add(1, 2);

// ── 数据 + 函数 ──
export function add(a: number, b: number) { return a + b; }
export function multiply(a: number, b: number) { return a * b; }
// 调用：add(1, 2) —— 和静态方法完全一致
```

| 差异 | 说明 |
|------|------|
| 命名空间 | `ClassName.method()` → `module.method()` |
| 导入 | 不需导入类 → `import { add } from './math'` 即可 |
| 语义 | 完全等价，写法更直接 |

---

### 4. 属性访问（getter/setter）→ 显式读取/写入函数
> **场景**：你在设计一个圆形几何模块，需要在设置半径时校验正数，并在获取面积时按公式计算。OOP 的 getter/setter 语法隐蔽了校验逻辑，而显式函数让行为一目了然。


```typescript
// ── OOP ──
class Circle {
  constructor(private _radius: number) {}
  get area() { return Math.PI * this._radius ** 2; }
  get radius() { return this._radius; }
  set radius(v: number) {
    if (v <= 0) throw new Error('半径必须 > 0');
    this._radius = v;
  }
}

// ── 数据 + 函数 ──
type Circle = { radius: number };

export function createCircle(radius: number): Circle {
  if (radius <= 0) throw new Error('半径必须 > 0');
  return { radius };
}

export function getArea(circle: Circle): number {
  return Math.PI * circle.radius ** 2;
}

export function setRadius(circle: Circle, v: number): void {
  if (v <= 0) throw new Error('半径必须 > 0');
  circle.radius = v;
}

export function getRadius(circle: Circle): number {
  return circle.radius;
}
```

| 差异 | 说明 |
|------|------|
| 语法 | `obj.prop` → `getProp(obj)` / `setProp(obj, v)` |
| 计算属性 | `get area()` → `getArea(obj)` 顶层函数 |
| 校验 | setter 内隐式 → `setRadius` 显式校验 |
| 确定不校验时 | 可直接读取字段 `circle.radius`，不必过函数 |

---

## 封装体系

### 5. 私有字段（`#private`）→ 模块级 WeakMap
> **场景**：银行账户的余额是敏感数据，外部代码绝对不应该能直接读取或修改。账户对象需要保证余额的封装性，任何对余额的访问都必须通过 `deposit` / `withdraw` 等方法进行。


```typescript
// ── OOP ──
class Account {
  #balance = 0;
  deposit(amount: number) { this.#balance += amount; }
  getBalance() { return this.#balance; }
}

// ── 数据 + 函数 ──
type Account = { id: string };

// 模块级 WeakMap — 不 export
const balances = new WeakMap<Account, number>();

export function createAccount(): Account {
  const acc: Account = { id: crypto.randomUUID() };
  balances.set(acc, 0);
  return acc;
}

export function deposit(acc: Account, amount: number): void {
  balances.set(acc, balances.get(acc)! + amount);
}

export function getBalance(acc: Account): number {
  return balances.get(acc)!;
}

// 外部模块拿不到 balances —— 硬边界，等同 #private
```

| 差异 | 说明 |
|------|------|
| 机制 | `#field` 引擎级 → `WeakMap` 模块级 |
| 硬边界 | 等同：外部不可访问 |
| 性能 | 引擎级私有可能更快 → WeakMap 有 O(1) 查找开销 |
| 序列化 | `#field` 漏不出 → WeakMap 也不会被 `JSON.stringify` 包含 |

---

### 6. Protected 方法 → 模块内函数（不 export）
> **场景**：一个图形库中，`BaseShape` 提供通用的计算逻辑（如计算边界框），这个逻辑需要被 `Rectangle`、`Circle` 等子类复用，但不应该暴露给最终用户。


```typescript
// ── OOP ──
class Base {
  protected helper() { /* 子类可用 */ }
}
class Derived extends Base {
  use() { this.helper(); }
}

// ── 数据 + 函数 ──
type BaseData = { value: number };
type DerivedData = BaseData & { extra: string };

// 模块内函数 —— 同一文件内可见，不 export
function helper(data: BaseData): void {
  // 仅供本模块使用
  data.value *= 2;
}

export function createBase(value: number): BaseData {
  return { value };
}

export function derivedOp(data: DerivedData): void {
  helper(data); // 同一模块可调用
  // 外部模块无法 import helper
}
```

| 差异 | 说明 |
|------|------|
| 可见范围 | `protected` 给子类 → 同一 `*.ts` 模块内可见 |
| 替代 | 组合替代继承后，同一模块内函数共享即可满足大部分场景 |
| 跨文件"protected" | 需要时：创建 `internal.ts` 不导出 `helper` 给外部 |

---

### 7. 包级私有 → 模块边界
> **场景**：一个 npm 包内部有一个缓存管理器，它被包内多个模块使用，但不是公共 API 的一部分。包只对外暴露 `createCache`、`deleteCache` 等方法，缓存管理器本身的类型和函数不应该被外部 import。


```typescript
// ── OOP（Java 的 package-private，TS 近似）──
// 约定：_prefix 表示内部，但无强制

// ── 数据 + 函数 ──
// 在 TS 中，模块边界天然就是包级私有
// 不 export = 仅模块内可见
// 需跨文件共享内部 API 时：
```

```typescript
// internal.ts —— 给同一包内使用，不对外
export type InternalState = { /* ... */ };
export function dangerousOp(state: InternalState): void { /* ... */ }

// index.ts —— 对外 API
export { createWidget, updateWidget } from './widget';
// 不重新 export internal.ts 中的内容
```

| 差异 | 说明 |
|------|------|
| 可见性控制 | `package` / `internal` 修饰符 → 模块 export / 不 export |
| 粒度 | 基于文件 → 基于文件（天然对应） |

---

## 多态体系

> **关键思路**：继承不是一个原子模式。它是三种不同需求的打包体。解包后各有所属。

继承解决的问题拆开来看：

| 继承在做什么 | 真实需求 | 数据+函数的回应 |
|-------------|---------|---------------|
| 子类获得父类方法实现 | **代码复用** | `export function` + 重导出 / 组合调用 |
| 子类可被当作父类使用 | **类型多态** | 标签联合 + 分发函数 |
| 子类扩展父类的某一步逻辑 | **模板/钩子** | 高阶函数 / 参数注入 |

下面逐一展开。

### 8a. 目的：代码复用（"少写一遍"）

子类不写任何代码就获得父类方法，是大部分日常继承的真实动机。

```typescript
// ── OOP ──
class Logger {
  format(msg: string) { return `[${Date.now()}] ${msg}`; }
}
class FileLogger extends Logger {          // extends 只为拿 format
  log(msg: string) {
    writeFile(`log.txt`, this.format(msg));
  }
}

// ── 数据 + 函数 ──
// 没有继承 —— 直接 import 共享的函数
export function format(msg: string): string {
  return `[${Date.now()}] ${msg}`;
}

import { format } from './logger';

export function log(filePath: string, msg: string): void {
  writeFile(filePath, format(msg));
}
```

| 差异 | 说明 |
|------|------|
| 机制 | `extends` 把父类所有方法拉到子类作用域 → `import` 精确选择要用的函数 |
| 可见性 | 子类获得所有父类方法（包括不需要的） → 只 import 用到的 |
| 命名冲突 | 父类子类同名方法覆盖 → 无冲突（import 可重命名 `as`） |
| Tree-shake | 用不到的方法仍随 class bundle → import 的函数才进包 |

`extends` 本质是一次性批量 `import` 但不可选择。数据+函数要求你显式精确地 import。

---

### 8b. 目的：类型多态（"不同形状走同一通路"）

确实需要区分变体走不同行为时，用标签联合。

```typescript
// ── OOP ──
abstract class Payment {
  abstract pay(amount: number): void;
}
class CreditCard extends Payment { pay(amount) { /* card */ } }
class WeChat extends Payment { pay(amount) { /* wechat */ } }

function checkout(payment: Payment, amount: number) {
  payment.pay(amount);
}

// ── 数据 + 函数 ──
type Payment =
  | { _tag: 'credit_card'; cardNumber: string }
  | { _tag: 'wechat'; openId: string };

export function pay(payment: Payment, amount: number): void {
  switch (payment._tag) {
    case 'credit_card': /* card */ break;
    case 'wechat': /* wechat */ break;
  }
}
```

但标签联合是 **封闭式** 多态——所有变体必须在 `type` 定义时枚举完。如果需要 **开放式** 多态（任意第三方可新增变体而不改中心代码），应改用"数据 + 函数成对注册"：

```typescript
// ── OOP ──
interface Payment {
  pay(amount: number): void;
}
// 任何地方的代码都能创建实现
class CreditCard implements Payment { /* ... */ }
class WeChat implements Payment { /* ... */ }

// ── 数据 + 函数 ──
// 多态不再是"一个对象上有方法"，而是"数据和函数打包注册"
type PaymentData = Record<string, unknown>;
type PaymentHandler = {
  data: PaymentData;
  pay: (data: PaymentData, amount: number) => void;
};

const creditCardHandler: PaymentHandler = {
  data: { cardNumber: '4111-1111-1111-1111' },
  pay: (data, amount) => { /* card logic */ },
};

const weChatHandler: PaymentHandler = {
  data: { openId: 'wx_abc123' },
  pay: (data, amount) => { /* wechat logic */ },
};

// 消费方只按契约调用
function checkout(handlers: PaymentHandler[], amount: number) {
  for (const h of handlers) h.pay(h.data, amount);
}

// 外部第三方可新增变体，不改 checkout
const payPalHandler: PaymentHandler = {
  data: { email: 'user@example.com' },
  pay: (data, amount) => { /* paypal logic */ },
};
checkout([creditCardHandler, weChatHandler, payPalHandler], 100);
```

这比 OOP 更灵活：**注册时只打包需要的函数**，而不是把整个 interface 都实现一遍。一个 handler 可以只提供 `pay` 而不提供 `refund`，消费方按需传递即可。

| 风格 | 封闭式（tagged union） | 开放式（handler 注册） |
|------|----------------------|----------------------|
| 变体范围 | 编译期固定 | 运行时任意扩展 |
| 调度模式 | `switch` 中心化 | 直接调用函数引用 |
| 新增变体 | 改 type + 改 switch 分支 | 不做中心代码，直接新增 handler |
| 穷举检查 | 编译器保证所有分支覆盖 | 无穷举保证（open for extension） |
| 适合场景 | 变体集合稳定（如协议消息类型） | 变体来自外部（如插件、三方扩展） |

两种都是"数据 + 函数"范围内的合法选择，按需取舍。

---

### 8c. 目的：模板方法 / 钩子（"框架定骨架，子类填空"）

```typescript
// ── OOP ──
abstract class DataExporter {
  export(): string {
    const data = this.fetchData();
    const formatted = this.format(data);
    return this.output(formatted);
  }
  protected abstract fetchData(): unknown;
  protected format(data: unknown): string { return JSON.stringify(data); }
  protected abstract output(data: string): string;
}
class CSVExporter extends DataExporter {
  fetchData() { return db.query('SELECT * FROM users'); }
  output(data) { return csvParse(data); }
}

// ── 数据 + 函数 ──
type ExportHooks = {
  fetchData: () => unknown;
  format?: (data: unknown) => string;
  output?: (formatted: string) => string;
};

export function createDefaultHooks(): ExportHooks {
  return {
    fetchData: () => { throw new Error('must provide fetchData'); },
    format: (data) => JSON.stringify(data),
  };
}

export function exportData(hooks: ExportHooks): string {
  const data = hooks.fetchData();
  const formatted = hooks.format ? hooks.format(data) : JSON.stringify(data);
  return hooks.output ? hooks.output(formatted) : formatted;
}

// CSV 场景
exportData({
  fetchData: () => db.query('SELECT * FROM users'),
  output: (data) => csvParse(data),
});

// 或用更轻量的方式 —— 函数参数
export function exportData(
  fetchData: () => unknown,
  format: (data: unknown) => string = JSON.stringify,
  output: (formatted: string) => string = (x) => x,
): string {
  const data = fetchData();
  return output(format(data));
}
```

| 差异 | 说明 |
|------|------|
| 结构 | 类 + `abstract` + `extends` → HOF + hooks 对象 |
| 默认值 | `protected` 公共方法提供默认 → `createDefaultHooks()` 或参数默认值 |
| 组合 | 一个类只能 `extends` 一个父类 → hooks 对象可以组合多个来源 |
| 扩展父类行为 | `super.method()` → 调用基函数后再做额外处理，显式组合 |

---

### 小结：继承三件事，三套替代

| 你以为继承在做什么 | 实际在解决 | 数据+函数怎么做 |
|-------------------|-----------|---------------|
| `extends` + 空体 | 白嫖父类方法 | 直接 `import` 那个函数 |
| `abstract method` + `override` | 多态分发 | 标签联合 + `_tag` switch |
| 模板方法 + `super.method()` | 扩展骨架中的某一步 | HOF / hooks 对象注入 |

### 9. 抽象类 / 接口 → 8b 开放多态的 sugar

> **场景**：图片处理工具需要一个统一的存储抽象——文件存储或内存缓存都可，调用方只关心 `get` / `set`，不关心背后是哪种。
>
> **本质**：接口多态就是 8b 的"注册时打包数据+函数"。

```typescript
// ── OOP ──
interface Storage {
  get(key: string): string | null;
  set(key: string, value: string): void;
}
// 调用方依赖 interface，不关心具体类
function loadConfig(storage: Storage) {
  return storage.get('config');
}

class FileStorage implements Storage {
  get(key: string) { return fs.readFile(key); }
  set(key: string, value: string) { fs.writeFile(key, value); }
}
class MemoryStorage implements Storage {
  private store = new Map();
  get(key: string) { return this.store.get(key) ?? null; }
  set(key: string, value: string) { this.store.set(key, value); }
}

loadConfig(new FileStorage());   // ✅ 多态
loadConfig(new MemoryStorage()); // ✅

// ── 数据 + 函数 ──
// 接口 = 函数签名类型，数据显式作第一参数传递
type MemoryData = { map: Map<string, string> };
type GetFn = (data: MemoryData, key: string) => string | null;
type SetFn = (data: MemoryData, key: string, value: string) => void;

// 调用方接收数据 + 函数，不关心背后是哪种存储
function loadConfig(
  storageData: MemoryData,
  get: GetFn,
) {
  return get(storageData, 'config');
}

const memStore = { map: new Map<string, string>() };
loadConfig(
  memStore,                              // 数据显式传入
  (data, key) => data.map.get(key) ?? null,  // 函数独立传入
);

// 也可打包成 handler 对象，便于传递
type StorageHandler = {
  data: MemoryData;
  get: GetFn;
};
function loadConfigV2(h: StorageHandler) {
  return h.get(h.data, 'config');
}
loadConfigV2({
  data: { map: new Map() },
  get: (data, key) => data.map.get(key) ?? null,
});

| 差异 | 说明 |
|------|------|
| 契约 | `implements Storage` 声明 → 结构类型自动满足，不需要声明 |
| 多态 | 类实例传入 → 只传需要的函数，不需完整 class |
| 调用 | `storage.get(key)` → `get(key)` 直接调用 |
| 本质 | 接口是开放多态的语法糖 → 见 8b 完整分析 |
---

### 10. instanceof / 类型守卫 → `_tag` 判别
> **场景**：API 返回的错误可能是网络错误、验证错误或业务错误，需要根据错误类型执行不同处理逻辑。`instanceof` 依赖原型链，`_tag` 直接通过字段值收窄类型。


```typescript
// ── OOP ──
class ApiError extends Error { /* ... */ }
class ValidationError extends Error { /* ... */ }
if (error instanceof ApiError) { /* ... */ }

// ── 数据 + 函数 ──
type AppError =
  | { _tag: 'api'; status: number; message: string }
  | { _tag: 'validation'; field: string; message: string };

export function handleError(err: AppError): void {
  if (err._tag === 'api') {
    // TypeScript 自动收窄为 { _tag: 'api'; status: number; ... }
    console.error(`API ${err.status}: ${err.message}`);
  }
}
```

| 差异 | 说明 |
|------|------|
| 机制 | prototype 链查找 → 字段值判定 |
| TS 推断 | `instanceof` 需要 class → `_tag` 直接收窄联合类型 |
| Tree-shake | class 定义不可树摇 → 联合类型 + 函数可树摇 |
| 安全性 | `instanceof` 可跨 frame 失效 → `_tag` 字符串稳定 |

---

### 11. 方法重载 → 函数重载 / 联合参数
> **场景**：渲染函数需要根据输入数据类型（字符串或数字）返回不同格式的结果。OOP 在类中重载方法，数据+函数用顶层函数重载签名。


```typescript
// ── OOP ──
class Renderer {
  render(data: string): string;
  render(data: number): string;
  render(data: unknown): string {
    if (typeof data === 'string') return `str:${data}`;
    return `num:${data}`;
  }
}

// ── 数据 + 函数 ──
// TS 函数重载
export function render(data: string): string;
export function render(data: number): string;
export function render(data: string | number): string {
  if (typeof data === 'string') return `str:${data}`;
  return `num:${data}`;
}
```

| 差异 | 说明 |
|------|------|
| 形式 | 类上的重载方法 → 顶层重载函数 |
| 调度 | 方法挂原型 → 函数签名 + 类型守卫 |

---

## 创建模式

### 12. 工厂方法 → create 函数（本身就是）
> **场景**：一个电商系统需要根据用户类型创建不同的用户对象——普通用户、VIP 用户、管理员。每种用户有不同的权限和初始配置。数据+函数中直接一个 `export function` 搞定，不需要 Factory 类包装。


```typescript
// ── OOP ──
class UserFactory {
  createAdmin(name: string): User {
    return new User(name, 'admin', true);
  }
}

// ── 数据 + 函数 ──
export function createAdminUser(name: string): User {
  return createUser(name, 'admin', true);
}
// 不再需要 Factory 类 —— 顶层函数即可
```

| 差异 | 说明 |
|------|------|
| 包装 | 工厂类实例 → 模块级 `export function` |
| 有用时 | 工厂类可以携带状态（如连接池）→ 状态作第一参数传入 |

---

### 13. 建造者模式 → 配置积累函数
> **场景**：一个 HTTP 客户端库需要灵活构建请求——不同 URL、方法、请求头、认证信息等。OOP 用链式 `set*` 方法，数据+函数用 `with*` 变换函数每次返回新配置。


```typescript
// ── OOP ──
class RequestBuilder {
  private url = '';
  private method = 'GET';
  private headers: Record<string, string> = {};
  setUrl(u: string) { this.url = u; return this; }
  setMethod(m: string) { this.method = m; return this; }
  addHeader(k: string, v: string) { this.headers[k] = v; return this; }
  build() { return { url: this.url, method: this.method, headers: this.headers }; }
}
new RequestBuilder().setUrl('/api').setMethod('POST').build();

// ── 数据 + 函数 ──
type RequestConfig = {
  url: string;
  method: string;
  headers: Record<string, string>;
};

export function createRequest(url: string): RequestConfig {
  return { url, method: 'GET', headers: {} };
}

export function withMethod(config: RequestConfig, method: string): RequestConfig {
  return { ...config, method };
}

export function withHeader(config: RequestConfig, key: string, value: string): RequestConfig {
  return { ...config, headers: { ...config.headers, [key]: value } };
}

// 调用：withMethod(withHeader(createRequest('/api'), 'Auth', 'token'), 'POST')
// 或用 pipe 辅助函数
```

| 差异 | 说明 |
|------|------|
| 链式 | `obj.method()` 链 → `fn(fn(x, ...), ...)` |
| 状态 | 可变 builder 对象 → 每次返回新配置（或原地修改） |
| pipe 辅助 | 可用泛用 `pipe(x, fn1, fn2, fn3)` 实现链式可读性 |

---

### 14. 单例 → 模块常量 / 惰性取值
> **场景**：配置文件在应用启动后就不会改变，需要在多处共享访问——数据库连接信息、API 密钥、功能开关等。ESM 模块级 `const` 天然是单例，比 `getInstance()` 更简单。


```typescript
// ── OOP ──
class Config {
  private static instance: Config;
  static getInstance() {
    if (!this.instance) this.instance = new Config();
    return this.instance;
  }
}

// ── 数据 + 函数 ──
// 方案 A：模块级常量（ESM 天然单例）
export const config = {
  apiUrl: 'https://api.example.com',
  timeout: 5000
};

// 方案 B：惰性初始化（需要异步或条件时）
let _db: Database | undefined;

export async function getDb(): Promise<Database> {
  if (!_db) {
    _db = await connect('postgres://...');
  }
  return _db;
}
```

| 差异 | 说明 |
|------|------|
| 机制 | `getInstance()` 静态方法 → 模块级 `const` / 惰性函数 |
| ESM 语义 | 模块只执行一次，天然单例 |

---

### 15. 对象池 → 模块级数组 + create/release 函数
> **场景**：数据库连接池需要频繁创建和销毁连接，通过复用已有连接减少开销。数据+函数的 `acquire(pool)` / `release(pool, conn)` 与 OOP 写法完全同构，只是 `pool` 变成了第一参数。


```typescript
// ── OOP ──
class ConnectionPool {
  private pool: Connection[] = [];
  acquire(): Connection { /* ... */ }
  release(conn: Connection): void { /* ... */ }
}

// ── 数据 + 函数 ──
type ConnectionPool = {
  available: Connection[];
  maxSize: number;
};

export function createPool(maxSize: number): ConnectionPool {
  return { available: [], maxSize };
}

export function acquire(pool: ConnectionPool): Connection | null {
  return pool.available.pop() ?? null;
}

export function release(pool: ConnectionPool, conn: Connection): void {
  if (pool.available.length < pool.maxSize) {
    pool.available.push(conn);
  }
}
```

| 差异 | 说明 |
|------|------|
| 所有权 | `this.pool` 私有字段 → pool 是第一参数 |
| 复用 | 与 OOP 完全同构 |

---

## 行为模式

### 16. 策略模式 → 函数参数
> **场景**：报表导出系统需要支持 PDF、Excel、CSV 三种格式，用户可在配置中切换。OOP 写法是在构造时注入策略类，数据+函数写法直接将排序函数作为参数传入，运行时动态切换。

```typescript
// ── OOP ──
interface SortStrategy {
  sort(data: number[]): number[];
}
class QuickSort implements SortStrategy { /* ... */ }
class MergeSort implements SortStrategy { /* ... */ }
class Sorter {
  constructor(private strategy: SortStrategy) {}
  sort(data: number[]) { return this.strategy.sort(data); }
}
new Sorter(new QuickSort()).sort([3, 1, 2]);

// ── 数据 + 函数 ──
// 策略 = 函数
type SortFn = (data: number[]) => number[];

export function quickSort(data: number[]): number[] { /* ... */ }
export function mergeSort(data: number[]): number[] { /* ... */ }

export function sort(data: number[], strategy: SortFn): number[] {
  return strategy(data);
}
// 调用：sort([3, 1, 2], quickSort)
```

| 差异 | 说明 |
|------|------|
| 接口 | `implements Strategy` → 函数类型签名 |
| 注入 | 构造注入 → 参数传入 |
| 开闭 | 同样满足：新增策略 = 新增函数 |

---

### 17. 观察者模式 → subscribe / unsubscribe 函数
> **场景**：前端组件需要监听用户登录状态变化，多个组件关心同一事件。OOP 写法是用 EventBus 类的方法，数据+函数写法将订阅/取消订阅定义为独立函数，返回清除函数便于组件卸载时自动解除绑定。

```typescript
// ── OOP ──
class EventBus {
  private handlers: Map<string, Function[]> = new Map();
  on(event: string, handler: Function) {
    if (!this.handlers.has(event)) this.handlers.set(event, []);
    this.handlers.get(event)!.push(handler);
  }
  emit(event: string, data: unknown) {
    this.handlers.get(event)?.forEach(h => h(data));
  }
}

// ── 数据 + 函数 ──
type EventBus = {
  handlers: Map<string, Set<Function>>;
};

export function createEventBus(): EventBus {
  return { handlers: new Map() };
}

export function on(bus: EventBus, event: string, handler: Function): () => void {
  if (!bus.handlers.has(event)) bus.handlers.set(event, new Set());
  bus.handlers.get(event)!.add(handler);
  // 返回 unsubscribe 函数
  return () => { bus.handlers.get(event)?.delete(handler); };
}

export function emit(bus: EventBus, event: string, data: unknown): void {
  bus.handlers.get(event)?.forEach(h => h(data));
}

// 调用：const off = on(bus, 'click', handleClick)
```

| 差异 | 说明 |
|------|------|
| 调用 | `bus.on(...)` → `on(bus, ...)` |
| 取消订阅 | 需持有 `off` 引用 → 同上 |
| 返回 unsubscribe | 类方法需手动追踪 → `on()` 直接返回清除函数 |

---

### 18. 装饰器（方法装饰器）→ 高阶函数
> **场景**：后端服务需要对所有 API 方法统一添加日志记录和性能监控。OOP 写法使用 TypeScript 装饰器语法 `@log`，数据+函数写法使用高阶函数 `withLogging` 包装原函数，两者在调用处都是透明调用，但后者更显式且无需装饰器编译支持。

```typescript
// ── OOP ──
function log(target: any, key: string, descriptor: PropertyDescriptor) {
  const original = descriptor.value;
  descriptor.value = function(...args: any[]) {
    console.log(`调用 ${key}`, args);
    return original.apply(this, args);
  };
}
class Service {
  @log
  doSomething(data: string) { /* ... */ }
}

// ── 数据 + 函数 ──
export function withLogging<T, Args extends any[], R>(
  fn: (ctx: T, ...args: Args) => R
): (ctx: T, ...args: Args) => R {
  return (ctx, ...args) => {
    console.log(`调用 ${fn.name}`, args);
    return fn(ctx, ...args);
  };
}

export function doSomething(ctx: ServiceCtx, data: string): void { /* ... */ }

// 使用：
export const loggedDoSomething = withLogging(doSomething);
```

| 差异 | 说明 |
|------|------|
| 语法 | `@decorator` 声明式 → `fn(fn(x))` 显式组合 |
| 绑定 | `apply(this, args)` 隐式 → `ctx` 显式第一参数 |
| 可见性 | 装饰器黑盒修改 → HOF 显式返回新函数 |

---

### 19. 中间件 / 管道 → 函数组合
> **场景**：Express 风格的后端服务需要依次经过认证、日志、错误处理、CORS 四个中间件。OOP 写法是 MiddlewareChain 类管理中间件数组，数据+函数写法直接用 `applyMiddlewares` 函数处理函数数组，执行顺序由数组顺序决定。

```typescript
// ── OOP ──
// 用 Chain of Responsibility 或中间件类
class MiddlewareChain {
  private middlewares: Function[] = [];
  use(fn: Function) { this.middlewares.push(fn); }
  execute(ctx: any) {
    // 顺序执行
  }
}

// ── 数据 + 函数 ──
type Middleware<T> = (ctx: T, next: () => void) => void;

export function applyMiddlewares<T>(
  ctx: T,
  middlewares: Middleware<T>[]
): void {
  // 更纯的方式 —— 不依赖中间件类实例
  let index = 0;
  const next = () => {
    if (index < middlewares.length) {
      middlewares[index++](ctx, next);
    }
  };
  next();
}
```

| 差异 | 说明 |
|------|------|
| 容器 | 中间件类实例 → 函数数组 |
| 执行 | `chain.execute(ctx)` → `applyMiddlewares(ctx, [fn1, fn2])` |

---

### 20. 迭代器模式 → 生成器函数 / 数组原生方法
> **场景**：游戏开发中需要遍历某个范围的坐标点 (x, y)，或者分页加载数据时需要惰性获取每一页。OOP 写法需要实现 Iterable 接口的类，数据+函数写法直接用生成器函数惰性产生值，省去类的包装。

```typescript
// ── OOP ──
class RangeIterator implements Iterable<number> {
  constructor(private start: number, private end: number) {}
  *[Symbol.iterator]() {
    for (let i = this.start; i <= this.end; i++) yield i;
  }
}
for (const n of new RangeIterator(1, 5)) { /* ... */ }

// ── 数据 + 函数 ──
export function* range(start: number, end: number): Generator<number> {
  for (let i = start; i <= end; i++) yield i;
}
function*取范围配置= (start, end) => range(start, end)
// 调用：
for (const n of range(1, 5)) { /* ... */ }
// 或：const nums = [...range(1, 5)]
```

| 差异 | 说明 |
|------|------|
| 包装 | 类实现 `Iterable` → 顶层 Generator 函数 |
| 组合 | `map`/`filter` 等需自定义 → 可直接用数组方法或 `pipe` |

---

### 21. 命令模式 → 函数 + 数据
> **场景**：撤销/重做功能需要将用户操作封装为命令对象存入历史栈。OOP 写法是 SaveCommand、SendCommand 等类实现统一的 Command 接口并持有内部状态，数据+函数写法用标签联合表示命令类型，执行器用 switch 分发。

```typescript
// ── OOP ──
interface Command { execute(): void; }
class SaveCommand implements Command {
  constructor(private data: any) {}
  execute() { /* save */ }
}
class SendCommand implements Command {
  constructor(private data: any) {}
  execute() { /* send */ }
}

// ── 数据 + 函数 ──
type Command =
  | { _tag: 'save'; data: any }
  | { _tag: 'send'; data: any };

export function execute(cmd: Command): void {
  switch (cmd._tag) {
    case 'save': /* save */ break;
    case 'send': /* send */ break;
  }
}
// 或更轻量：命令就是函数
type CommandFn = () => void;
```

| 差异 | 说明 |
|------|------|
| 载体 | 命令对象上的 `execute()` → 数据 + 分发函数 |
| 序列化 | class 需反序列化 → plain object 可直接 `JSON.parse` |

---

## 资源与生命周期

### 22. 打开/关闭模式 → connect / close 函数
> **场景**：数据导出服务需要在每次任务完成后确保数据库连接关闭，避免连接泄漏。`connect` 返回 plain 对象，`query(db, sql)` 读取字段，`close(db)` 释放——生命周期全部显式。


```typescript
// ── OOP ──
class Database {
  private conn: Connection;
  async connect() { this.conn = await createConnection(); }
  async query(sql: string) { return this.conn.query(sql); }
  async close() { await this.conn.close(); }
}
await db.connect(); await db.query('SELECT 1'); await db.close();

// ── 数据 + 函数 ──
type Database = {
  conn: Connection | null;
  url: string;
};

export async function connect(url: string): Promise<Database> {
  const db: Database = { conn: null, url };
  db.conn = await createConnection(url);
  return db;
}

export async function query(db: Database, sql: string) {
  if (!db.conn) throw new Error('not connected');
  return db.conn.query(sql);
}

export async function close(db: Database): Promise<void> {
  if (db.conn) {
    await db.conn.close();
    db.conn = null;
  }
}

// 调用：
// const db = await connect('postgres://...')
// await query(db, 'SELECT 1')
// await close(db)
```

| 差异 | 说明 |
|------|------|
| 生命周期 | 构造+方法+销毁 都在实例上 → 全是独立函数 |
| 状态 | `this.conn` 内部 → `db.conn` 字段可见 |
| 异常状态 | 构造器可能抛出 → `connect` 返回前可检查 |

---

### 23. RAII / 自动清理 → 显示 close + try/finally
> **场景**：批处理作业中每次处理一条记录都需要临时文件操作，处理完成后无论成功或失败都必须清理。`withDb(url, fn)` 包装函数用 `try/finally` 保证释放，比等待 GC 更确定。


```typescript
// ── OOP ──
// C++ RAII：析构函数自动释放
// 一些 TS 库用 Symbol.dispose 做类似

// ── 数据 + 函数 ──
export async function withDb<T>(
  url: string,
  fn: (db: Database) => Promise<T>
): Promise<T> {
  const db = await connect(url);
  try {
    return await fn(db);
  } finally {
    await close(db);
  }
}

// 调用：
await withDb('postgres://...', async (db) => {
  return await query(db, 'SELECT 1');
});
```

| 差异 | 说明 |
|------|------|
| 自动释放 | 析构函数隐式 → `with*` 包装函数显式 |
| 优点 | 确定性释放（而不是等 GC） |

---

## 错误处理

### 24. 异常 throw → Result / 标签错误
> **场景**：用户注册时验证用户名是否已存在，是预期内的业务逻辑，应作为正常返回值而非异常。`Result` 标签联合让调用方必须处理"已存在"的分支，比 `try/catch` 更安全。


```typescript
// ── OOP ──
class NotFoundError extends Error {
  constructor(public id: string) { super(`Not found: ${id}`); }
}
function findUser(id: string): User {
  const user = db.find(id);
  if (!user) throw new NotFoundError(id);
  return user;
}
try {
  const user = findUser('123');
} catch (e) {
  if (e instanceof NotFoundError) { /* handle */ }
}

// ── 数据 + 函数 ──
type Result<T, E> =
  | { _tag: 'ok'; value: T }
  | { _tag: 'err'; error: E };

type NotFound = { _tag: 'not_found'; id: string };
type UserError = NotFound | { _tag: 'db_error'; message: string };

export function findUser(users: User[], id: string): Result<User, NotFound> {
  const user = users.find(u => u.id === id);
  return user
    ? { _tag: 'ok', value: user }
    : { _tag: 'err', error: { _tag: 'not_found', id } };
}

// 调用方：
const result = findUser(users, '123');
if (result._tag === 'ok') {
  console.log(result.value);
} else {
  console.error(`Not found: ${result.error.id}`);
}
```

| 差异 | 说明 |
|------|------|
| 控制流 | `throw` 跳转子 → 返回值带错误标记 |
| 类型安全 | `catch` 中类型未知 → 返回类型精确包含所有错误变体 |
| 调用方强制 | 可能忘了 `try` → 必须解构 `Result` |
| 性能 | `throw` 开销高 → 正常返回无开销 |
| 适合场景 | 不可恢复/基础设施错误用 throw → 业务逻辑预期错误用 Result |

---

### 25. 自定义 Error 类 → 标签联合 + 工厂
> **场景**：表单验证中多个字段有不同的验证错误类型，需要结构化返回给前端，前端根据错误类型和字段名展示对应提示。`{ _tag, field, message }` 可直接 JSON 序列化传客户端。


```typescript
// ── OOP ──
class ValidationError extends Error {
  constructor(public field: string, message: string) {
    super(message);
    this.name = 'ValidationError';
  }
}

// ── 数据 + 函数 ──
export type ValidationError = {
  _tag: 'validation_error';
  field: string;
  message: string;
};

export function createValidationError(
  field: string, message: string
): ValidationError {
  return { _tag: 'validation_error', field, message };
}
```

| 差异 | 说明 |
|------|------|
| 结构 | `extends Error` → `{ _tag, ... }` plain object |
| 堆栈 | `Error.captureStackTrace` 自动 → 需要时显式 `new Error().stack` |
| 序列化 | Error 不全被 `JSON.stringify` → 直接可 JSON 序列化 |

---

## 语言特性映射

### 26. `this` 绑定 → 第一参数

> **场景**：当需要将实例方法作为回调函数传递，或赋值给变量后调用时，OOP 中 `this` 上下文会丢失导致运行时错误；而数据+函数范式中根本不存在 `this`，函数引用永远有效。

```typescript
// ── OOP ──
class Counter {
  count = 0;
  increment() { this.count++; }
  getValue() { return this.count; }
}
const c = new Counter();
c.increment();
const fn = c.increment; // ❌ this 丢失

// ── 数据 + 函数 ──
type Counter = { count: number };

export function createCounter(): Counter {
  return { count: 0 };
}

export function increment(c: Counter): void {
  c.count++;
}

export function getValue(c: Counter): number {
  return c.count;
}

const c = createCounter();
increment(c);
const fn = increment; // ✅ 永远不会丢失绑定 —— 没有 this
fn(c); // ✅ 显式传参
```

| 差异 | 说明 |
|------|------|
| 绑定问题 | `this` 随上下文丢失 → 不存在（参数显式传递） |
| 函数引用 | `obj.method` 需 `.bind`/箭头函数 → 直接传函数引用 |

---

### 27. 链式调用（fluent API）→ pipe / 显式序列
> **场景**：构建如查询构造器、日期链式 API 等流式接口时，OOP 通过方法链实现自然流畅；但数据+函数范式需要显式 pipe 或顺序调用来处理数据转换。


```typescript
// ── OOP ──
query.select('*')
     .from('users')
     .where('age > 18')
     .orderBy('name')
     .execute();

// ── 数据 + 函数 ──
// 方案 A：每次返回新对象
export function pipe<T>(x: T, ...fns: ((x: T) => T)[]): T {
  return fns.reduce((acc, fn) => fn(acc), x);
}

pipe(
  createQuery(),
  q => select(q, '*'),
  q => from(q, 'users'),
  q => where(q, 'age > 18'),
  q => orderBy(q, 'name')
);

// 方案 B：原地修改 —— 如果性能敏感 + 不关心不可变
export function select(query: Query, fields: string): void {
  query.fields = fields;
}
// 顺序调用即可
```

| 差异 | 说明 |
|------|------|
| 可读性 | `obj.method()` 链 → `pipe(x, fn1, fn2, fn3)` |
| 中间对象 | 每次返回新对象（不可变风格）或原地修改 |
| 可调试性 | 链式断点困难 → pipe 每步都是独立函数调用 |

---

### 28. 方法引用作为回调 → 函数直接作为回调
> **场景**：将对象方法注册为 DOM 事件处理器、定时器回调或数组迭代方法时，OOP 中 `this` 会指向错误目标（undefined 或触发元素），需要额外处理上下文绑定。


```typescript
// ── OOP ──
class Handler {
  value = 42;
  handleClick(e: Event) {
    console.log(this.value); // ❌ this 为 undefined 或 button
  }
}
button.addEventListener('click', new Handler().handleClick); // 有问题

// ── 数据 + 函数 ──
type Handler = { value: number };

export function createHandler(): Handler {
  return { value: 42 };
}

export function handleClick(handler: Handler, e: Event): void {
  console.log(handler.value);
}

// 需要包一层，但 this 问题不存在
const handler = createHandler();
button.addEventListener('click', (e) => handleClick(handler, e));
// 或者：button.addEventListener('click', handleClick.bind(null, handler))
```

| 差异 | 说明 |
|------|------|
| this 丢失 | 需要 `.bind`/箭头函数 → 函数本来就没有 `this`，但参数需绑定 |
| 重量 | 等同于 OOP 中同样需要箭头函数包裹 |

---

### 29. `toString` / `toJSON` → 独立序列化函数
> **场景**：需要将领域对象转换为字符串用于日志/调试，或转换为 JSON 用于 API 响应/存储时，OOP 中可自定义 `toString`/`toJSON` 方法；数据+函数中使用独立函数实现显式序列化更清晰。


```typescript
// ── OOP ──
class Point {
  constructor(public x: number, public y: number) {}
  toString() { return `(${this.x}, ${this.y})`; }
  toJSON() { return { x: this.x, y: this.y, type: 'point' }; }
}

// ── 数据 + 函数 ──
type Point = { x: number; y: number };

export function createPoint(x: number, y: number): Point {
  return { x, y };
}

export function pointToString(p: Point): string {
  return `(${p.x}, ${p.y})`;
}

export function pointToJSON(p: Point): object {
  return { x: p.x, y: p.y, type: 'point' };
}

// 需要 JSON.stringify 特殊处理时，可以给对象加 toJSON 字段
// （协议层面的例外 —— 调用 JSON.stringify 时自动调取）
export function createPointJSONAware(x: number, y: number): Point & { toJSON(): object } {
  return { x, y, toJSON() { return { x, y, type: 'point' }; } };
}
```

| 差异 | 说明 |
|------|------|
| 协议方法 | 对象上的 `toString` → 模块函数 `pointToString(p)` |
| JSON 序列化 | `JSON.stringify` 自动调 `toJSON` → 可以保留 `toJSON` 作为例外 |
| 原则 | 调用的显式 vs 隐式 |

---

### 30. `valueOf` / 运算符重载 → 独立数值函数
> **场景**：当领域对象需要参与算术运算（如金额相加、向量加减）或在数值上下文中使用时，OOP 可定义 `valueOf` 实现隐式转换；数据+函数必须显式调用数值函数，牺牲便利性换取类型安全。


```typescript
// ── OOP ──
class Money {
  constructor(public amount: number, public currency: string) {}
  valueOf() { return this.amount; } // 允许算术运算
}

// ── 数据 + 函数 ──
type Money = {
  amount: number;
  currency: string;
};

export function createMoney(amount: number, currency: string): Money {
  return { amount, currency };
}

export function addMoney(a: Money, b: Money): Money {
  if (a.currency !== b.currency) throw new Error('Currency mismatch');
  return { amount: a.amount + b.amount, currency: a.currency };
}

export function toNumber(m: Money): number {
  return m.amount;
}
// 但无法自动参与 + / * —— 必须显式调用
```

| 差异 | 说明 |
|------|------|
| 隐式转换 | `a + b` 触发 `valueOf` → 必须 `addMoney(a, b)` |
| 安全性 | 隐式转换可能意外 — 显式函数意味着类型安全 |
| 权衡 | 失去运算符的便利，获得类型精确性 |

---

## 附录：快速查找表

| 编号 | OOP 模式 | 数据 + 函数形式 | 调用差异 | 适用场景 |
|------|----------|----------------|----------|----------|
| 1 | 实例方法 | `export function` | `obj.method()` → `fn(obj)` | 需要在对象上执行操作 |
| 2 | 构造器 | `create*` / `make*` | `new Class()` → `createX()` | 创建复杂对象 |
| 3 | 静态方法 | 模块级函数 | `Class.method()` → 不需类前缀 | 工具函数/命名空间 |
| 4 | Getter/Setter | `getField` / `setField` | `obj.prop` → `getF(obj)` | 字段读写需逻辑 |
| 5 | `#private` 字段 | 模块级 WeakMap | 同不可访问 | 真正私有状态 |
| 6 | `protected` 方法 | 模块内不 export 函数 | 同模块内可见 | 基类可访问成员 |
| 7 | `extends`（代码复用） | 共享 `export function` + import | `extends` 全量拉取 → 精确 import | 代码复用 |
| 8 | `extends`（类型多态） | 标签联合 + `_tag` switch | `abstract method` → `switch` 分发 | 类型安全的多态 |
| 9 | `extends`（模板方法） | HOF / hooks 对象注入 | `super.method()` → 显式组合 | 算法框架定制 |
| 10 | 接口 / 抽象类 | type 约束 / 函数签名 | `implements` → 结构类型 | 类型约束 |
| 11 | 工厂 | `create*` 顶层函数 | 不需要工厂类 | 多种构造逻辑 |
| 12 | 建造者 | 配置积累函数 | `obj.method().method()` → `fn(fn(x))` | 复杂对象构造 |
| 13 | 单例 | 模块常量 / 惰性函数 | `getInstance()` → `import` / `getX()` | 全局唯一资源 |
| 14 | 策略 | 函数参数 | `new Strategy()` → 传函数 | 运行时算法切换 |
| 15 | 观察者 | `on` / `emit` 函数 | `bus.on()` → `on(bus)` | 事件系统 |
| 16 | 装饰器 | HOF 包裹 | `@dec` → `dec(fn)` | 运行时增强 |
| 17 | 命令 | tag union + 分发函数 | `cmd.execute()` → `execute(cmd)` | 行为封装/撤销 |
| 18 | 迭代器 | Generator 函数 | `new Iter()` → `gen()` | 惰性遍历 |
| 19 | 资源生命周期 | `connect` / `close` | `new Resource()` → `connect()` | 数据库/文件 |
| 20 | RAII | `with*` 包装函数 | 析构隐式 → `try/finally` 显式 | 资源获取/释放 |
| 21 | throw 异常 | Result 标签联合 | `try/catch` → `if (r._tag)` | 错误处理 |
| 22 | `this` | 第一参数 | 无需绑定 | 方法回调/提取 |
| 23 | 链式调用 | `pipe(x, fn1, fn2)` | `.method()` → `pipe()` | 流式数据转换 |
| 24 | `toString` / `toJSON` | `toStr` / `toJSON` 函数 | `obj.toString()` → `toStr(obj)` | 序列化/调试 |
| 25 | 对象池 | 池 DTO + acquire/release | `pool.acquire()` → `acquire(pool)` | 高频创建对象 |
| 26 | 中间件链 | 函数数组 | `chain.use(fn)` → `[fn1, fn2]` | 请求处理链 |
| 27 | 方法回调（this 问题） | 显式上下文参数 | `obj.method` → `(ctx) => fn(ctx)` | 事件处理器 |
| 28 | 运算符重载 | 独立数值函数 | `a + b` → `add(a, b)` | 算术运算 |
| 29 | `instanceof` | `_tag` 判别 | `x instanceof Y` → `x._tag === 'y'` | 类型检查 |
| 30 | 包级私有 | 模块 export 边界 | 同：不 export = 私有 | 模块内私有 |

---

> 参考资料：[数据与函数分离：回归最本质的编程范式](../README.md) · [AGENTS.md](../AGENTS.md)