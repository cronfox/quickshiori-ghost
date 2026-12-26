// 确保全局对象在各种环境下都能找到
if (typeof globalThis === 'undefined') {
    var globalObj = (typeof window !== 'undefined') ? window :
                    (typeof global !== 'undefined') ? global :
                    (typeof self !== 'undefined') ? self : this;
    // 在 QuickJS 中，globalThis 通常已经存在
}

// 某些 Polyfill 需要全局引用
if (typeof window === 'undefined') {
    globalThis.window = globalThis;
}