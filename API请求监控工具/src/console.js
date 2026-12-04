  function addConsoleLog(type, ...args) {
    const timestamp = new Date().toLocaleTimeString();
    const content = args
      .map((arg) => {
        if (arg === null) return "null";
        if (arg === undefined) return "undefined";
        // 处理 Error 对象，包括堆栈信息
        if (arg instanceof Error) {
          return `${arg.name}: ${arg.message}${
            arg.stack ? "\n" + arg.stack : ""
          }`;
        }
        // 处理异常对象，即使不是Error实例
        if (arg && typeof arg === "object" && (arg.message || arg.stack || arg.name)) {
          const name = arg.name || "Object";
          const message = arg.message || "";
          const stack = arg.stack || "";
          if (stack) {
            return `${name}: ${message}\n${stack}`;
          } else if (message) {
            return `${name}: ${message}`;
          }
        }
        if (typeof arg === "object") {
          try {
            return JSON.stringify(arg, null, 2);
          } catch (e) {
            try {
              const seen = new WeakSet();
              return JSON.stringify(arg, (key, value) => {
                if (typeof value === "object" && value !== null) {
                  if (seen.has(value)) {
                    return "[Circular]";
                  }
                  seen.add(value);
                }
                return value;
              }, 2);
            } catch (e2) {
              return String(arg);
            }
          }
        }
        return String(arg);
      })
      .join(" ");

    const dedupKey = type + "\0" + content;
    const now = Date.now();
    if (dedupKey === lastConsoleDedupKey && now - lastConsoleDedupAt < CONSOLE_DEDUP_MS) {
      return;
    }
    lastConsoleDedupKey = dedupKey;
    lastConsoleDedupAt = now;

    consoleLogs.push({ type, timestamp, content });

    // 限制日志数量（环形缓冲：shift 循环，禁止 splice 大展开）
    while (consoleLogs.length > CONSOLE_MEM_MAX) {
      consoleLogs.shift();
    }

    // 增量追加显示（仅在 monitorWindow 可用时更新；全量重建见 updateConsoleLogs）
    try {
      if (typeof monitorWindow !== "undefined" && monitorWindow && !monitorWindow.closed) {
        setTimeout(() => {
          appendConsoleLogEntry({ type, timestamp, content });
        }, 0);
      }
    } catch (e) {
    }
  }

  // 立即拦截控制台方法，确保从页面加载开始就能捕获所有日志
  (function interceptConsoleMethods() {
    console.log = function (...args) {
      addConsoleLog("log", ...args);
      originalConsole.log.apply(console, args);
    };

    console.error = function (...args) {
      addConsoleLog("error", ...args);
      originalConsole.error.apply(console, args);
    };

    console.warn = function (...args) {
      addConsoleLog("warn", ...args);
      originalConsole.warn.apply(console, args);
    };

    console.info = function (...args) {
      addConsoleLog("info", ...args);
      originalConsole.info.apply(console, args);
    };

    console.debug = function (...args) {
      addConsoleLog("debug", ...args);
      originalConsole.debug.apply(console, args);
    };

    // 拦截 trace 方法以捕获堆栈跟踪
    console.trace = function (...args) {
      addConsoleLog("trace", ...args);
      originalConsole.trace.apply(console, args);
    };

    // 拦截其他控制台方法
    if (originalConsole.table) {
      console.table = function (...args) {
        addConsoleLog("table", ...args);
        originalConsole.table.apply(console, args);
      };
    }

    if (originalConsole.time) {
      console.time = function (...args) {
        addConsoleLog("time", ...args);
        originalConsole.time.apply(console, args);
      };
    }

    if (originalConsole.timeEnd) {
      console.timeEnd = function (...args) {
        addConsoleLog("timeEnd", ...args);
        originalConsole.timeEnd.apply(console, args);
      };
    }

    if (originalConsole.timeLog) {
      console.timeLog = function (...args) {
        addConsoleLog("timeLog", ...args);
        originalConsole.timeLog.apply(console, args);
      };
    }

    if (originalConsole.count) {
      console.count = function (...args) {
        addConsoleLog("count", ...args);
        originalConsole.count.apply(console, args);
      };
    }

    if (originalConsole.countReset) {
      console.countReset = function (...args) {
        addConsoleLog("countReset", ...args);
        originalConsole.countReset.apply(console, args);
      };
    }

    if (originalConsole.group) {
      console.group = function (...args) {
        addConsoleLog("group", ...args);
        originalConsole.group.apply(console, args);
      };
    }

    if (originalConsole.groupCollapsed) {
      console.groupCollapsed = function (...args) {
        addConsoleLog("groupCollapsed", ...args);
        originalConsole.groupCollapsed.apply(console, args);
      };
    }

    if (originalConsole.groupEnd) {
      console.groupEnd = function (...args) {
        addConsoleLog("groupEnd", ...args);
        originalConsole.groupEnd.apply(console, args);
      };
    }

    if (originalConsole.clear) {
      console.clear = function (...args) {
        addConsoleLog("clear", ...args);
        originalConsole.clear.apply(console, args);
      };
    }

    if (originalConsole.assert) {
      console.assert = function (...args) {
        addConsoleLog("assert", ...args);
        originalConsole.assert.apply(console, args);
      };
    }

    if (originalConsole.dir) {
      console.dir = function (...args) {
        addConsoleLog("dir", ...args);
        originalConsole.dir.apply(console, args);
      };
    }

    if (originalConsole.dirxml) {
      console.dirxml = function (...args) {
        addConsoleLog("dirxml", ...args);
        originalConsole.dirxml.apply(console, args);
      };
    }

    if (originalConsole.profile) {
      console.profile = function (...args) {
        addConsoleLog("profile", ...args);
        originalConsole.profile.apply(console, args);
      };
    }

    if (originalConsole.profileEnd) {
      console.profileEnd = function (...args) {
        addConsoleLog("profileEnd", ...args);
        originalConsole.profileEnd.apply(console, args);
      };
    }

    if (originalConsole.timeStamp) {
      console.timeStamp = function (...args) {
        addConsoleLog("timeStamp", ...args);
        originalConsole.timeStamp.apply(console, args);
      };
    }
  })();

  // 注入脚本以捕获页面主上下文（Main World）的控制台日志
  // 解决沙箱隔离导致无法捕获页面脚本（如Vue、ElementUI）产生的日志的问题
  (function injectConsoleInterceptor() {
    try {
      const scriptContent = `
        (function() {
          // 防止重复注入
          if (window.__api_monitor_intercepted) return;
          window.__api_monitor_intercepted = true;
          
          const originalConsole = {
            log: console.log,
            error: console.error,
            warn: console.warn,
            info: console.info,
            debug: console.debug
          };

          // 格式化参数为字符串，处理循环引用和Error对象
          function formatArgs(args) {
            return args.map(arg => {
              try {
                if (arg === null) return "null";
                if (arg === undefined) return "undefined";
                if (arg instanceof Error) {
                  return arg.name + ": " + arg.message + (arg.stack ? "\\n" + arg.stack : "");
                }
                // 处理类似Error的对象
                if (arg && typeof arg === "object" && (arg.message || arg.stack || arg.name)) {
                   const name = arg.name || "Object";
                   const message = arg.message || "";
                   const stack = arg.stack || "";
                   if (stack) return name + ": " + message + "\\n" + stack;
                   if (message) return name + ": " + message;
                }
                if (typeof arg === "object") {
                  const seen = new WeakSet();
                  return JSON.stringify(arg, (key, value) => {
                    if (typeof value === "object" && value !== null) {
                      if (seen.has(value)) return "[Circular]";
                      seen.add(value);
                    }
                    return value;
                  }, 2);
                }
                return String(arg);
              } catch (e) {
                return String(arg);
              }
            }).join(" ");
          }

          // 拦截指定的控制台方法
          function intercept(type) {
            if (!originalConsole[type]) return;
            console[type] = function(...args) {
              try {
                // 格式化日志内容
                let content = formatArgs(args);
                
                // 尝试获取堆栈信息并添加到日志中
                try {
                  const err = new Error();
                  if (err.stack) {
                    // stack format usually:
                    // Error
                    //    at console.warn (<anonymous>:...)
                    //    at <user_code>
                    const lines = err.stack.split('\\n');
                    // Skip the first line (Error) and the second line (this interceptor function)
                    // We want to show where the log actually happened
                    if (lines.length > 2) {
                       // Find the first line that is NOT from our interceptor code
                       // Since this is an injected script, identifying "our" code might be tricky 
                       // but generally simply skipping the top frames is enough.
                       // We append the stack trace starting from the caller
                       const callerStack = lines.slice(2).join('\\n');
                       if (callerStack) {
                         content += '\\n\\n[Stack Trace]\\n' + callerStack;
                       }
                    }
                  }
                } catch (stackErr) {
                  // ignore stack capture errors
                }

                // 发送自定义事件给用户脚本
                window.dispatchEvent(new CustomEvent('api-monitor-console-log', {
                  detail: { type, content }
                }));
              } catch (e) {
                // 忽略错误，防止破坏应用
              }
              // 调用原始方法
              originalConsole[type].apply(console, args);
            };
          }

          ['log', 'error', 'warn', 'info', 'debug'].forEach(intercept);
        })();
      `;

      const script = document.createElement('script');
      script.textContent = scriptContent;
      // document-start 阶段 head/documentElement 可能都还没就绪
      const mountTarget =
        document.head ||
        document.documentElement ||
        (document.body || null);
      if (mountTarget) {
        mountTarget.appendChild(script);
        script.remove(); // 执行后移除标签
      } else {
        // 实在没有挂载点：等 DOM 解析出根节点后再注入
        document.addEventListener(
          "DOMContentLoaded",
          function injectLater() {
            const target = document.head || document.documentElement;
            if (target) {
              const s2 = document.createElement("script");
              s2.textContent = scriptContent;
              target.appendChild(s2);
              s2.remove();
            }
          },
          { once: true }
        );
      }

      // 监听来自页面上下文的日志事件
      window.addEventListener('api-monitor-console-log', function(e) {
        if (e.detail) {
          addConsoleLog(e.detail.type, e.detail.content);
        }
      });

    } catch (e) {
      console.error('注入控制台拦截脚本失败:', e);
    }
  })();

  // 捕获未处理的异常
  window.addEventListener('error', function(event) {
    addConsoleLog('error', `Uncaught Error: ${event.message}\n${event.filename}:${event.lineno}:${event.colno}\nSTACK: ${event.error?.stack || 'No stack trace'}`);
  });

  // 捕获未处理的Promise拒绝
  window.addEventListener('unhandledrejection', function(event) {
    addConsoleLog('error', `Unhandled Promise Rejection: ${event.reason || 'Unknown reason'}\nSTACK: ${event.reason?.stack || 'No stack trace'}`);
  });

  // 捕获资源加载错误
  window.addEventListener('load', function() {
    // 使用 PerformanceObserver 捕获资源加载问题
    if (window.PerformanceObserver) {
      const perfObserver = new PerformanceObserver((list) => {
        list.getEntries().forEach((entry) => {
          if (entry.entryType === 'resource') {
            // 检查资源加载时间过长的情况
            if (entry.duration > 5000) { // 超过5秒的资源加载
              addConsoleLog('warn', `Slow Resource Loading: ${entry.name} took ${Math.round(entry.duration)}ms`);
            }

            // 检查资源加载错误
            if (entry.transferSize === 0 && entry.decodedBodySize > 0) {
              addConsoleLog('error', `Resource Failed to Load: ${entry.name}`);
            }
          } else if (entry.entryType === 'navigation') {
            // 检查页面加载性能问题
            if (entry.loadEventEnd - entry.fetchStart > 10000) { // 页面加载超过10秒
              addConsoleLog('warn', `Slow Page Load: took ${Math.round(entry.loadEventEnd - entry.fetchStart)}ms`);
            }
          }
        });
      });

      try {
        perfObserver.observe({entryTypes: ['resource', 'navigation']});
      } catch(e) {
        console.warn('Could not start PerformanceObserver:', e.message);
      }
    }
  });

  // 监听资源加载错误
  window.addEventListener('error', function(event) {
    if (event.target !== window) {
      // 这是一个资源加载错误（如图片、脚本、样式表等）
      addConsoleLog('error', `Resource Load Error: ${event.target.localName || 'Unknown'} - ${event.target.src || event.target.href || 'Unknown source'}`);
    }
  }, true);  // 使用捕获阶段