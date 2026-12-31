# 快速切换会话 · dsh-astra-fastswitch

在 [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) 切换会话时，把首屏历史消息请求的 `minMessages` 下限从 50 降到 20，以减少首屏需要处理的历史量。**默认开启**。

> 社区插件，不是 DeepSeek 官方产品。
>
> 从 v0.2.0 起本项目改名为 `dsh-astra-fastswitch`（原名 `dsh-fastswitch`）。

## 功能

- 只改写符合条件的首次 `session/follow` 请求的 `minMessages` 下限，不是 20 条硬上限；Host 仍会根据 `minTurns` 等窗口要求返回更多消息。
- 加载更早、重连窗口大于 50 及其他请求全部原样透传。
- 不缓存会话、不改动已保存的会话内容；更早的消息仍可通过 DSH 的「加载更早」入口查看。
- 在**插件管理 → 快速切换**中关闭开关可立即恢复原首屏请求，重新开启也立即生效；停用或卸载会恢复原函数。

## 安装

```text
plugin_manager install_bundle github:camik86/dsh-astra-fastswitch
```

或：

```bash
dsh plugin --profile desktop add github:camik86/dsh-astra-fastswitch
```

## 限制与兼容性

实际效果取决于 Host 返回的窗口大小、会话长度与机器负载；降低下限并不保证每次少返回消息，也不保证解决所有切换卡顿。面向 DSH Desktop/Web 0.3.0-rc.4 的客户端请求格式，并已在 DSH 0.4.0-rc.1 上验证可加载（`engines.dsh`: `>=0.3.0-rc.1 <0.5.0-0`），升级后若协议变化需要更新。设置页计数只记录尝试改写的请求次数。

## 测试

```bash
node --test
```

## 许可

[MIT](LICENSE)
