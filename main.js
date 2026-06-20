// ── 1. 类式 OOP ──────────────────────────────────────

export class Person {
    constructor(name) {
        this.name = name;
    }

    sayHello() {
        console.log(`Hello, my name is ${this.name}`);
    }

    changeName(name) {
        this.name = name;
    }
}

const alice = new Person('Alice');
alice.sayHello();
alice.changeName('Alicia');

// ── 2. 工厂函数（对象组合）────────────────────────────

export function createPersonWithMethods(name) {
    return {
        name,
        sayHello() {
            console.log(`Hello, my name is ${this.name}`);
        },
        changeName(next) {
            this.name = next;
        },
    };
}

const bob = createPersonWithMethods('Bob');
bob.sayHello();
bob.changeName('Bobby');
bob.sayHello();

// ── 3. 数据 + 函数 ────────────────────────────────────

const internals = new WeakMap();

export function createPerson(name) {
    const person = { name };
    internals.set(person, { displayId: crypto.randomUUID() });
    return person;
}

export function sayHello(person) {
    console.log(`Hello, my name is ${person.name}`);
}

export function changeName(person, name) {
    person.name = name;
}

function getDisplayId(person) {
    return internals.get(person).displayId;
}

const carol = createPerson('Carol');

sayHello(carol);
changeName(carol, 'Caroline');
sayHello(carol);
