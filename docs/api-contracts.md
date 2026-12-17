# API v1

所有路径以 /api/v1/ 为前缀。敏感响应为 no-store。JSON 写请求上限 64 KiB，备份校验与追加恢复上限 4.1 MB。错误含 error.code、message 和独立 requestId。

| 方法 | 路径 | 用途 |
| --- | --- | --- |
| GET | health | 进程和契约版本，不探测数据内容 |
| POST | redeem | code、requestId 加 Authorization Bearer，返回 visual、claimed、checkpoint |
| POST | recipient/resume | requestId 加原凭证，仅恢复视觉与进度 |
| POST | recipient/checkpoint | 标记到达礼盒，幂等 |
| POST | recipient/reveal | 到达礼盒后再次检查权限，解密并返回 letter |
| POST | recipient/replay | 以独立 eventId 去重 |
| GET | auth/github、auth/github/callback、auth/session | 登录、回调及当前所有者会话 |
| POST | auth/logout、auth/reauth/start | 退出或按目的发起二次授权 |

管理端统一使用同源 POST、Cookie、X-Noel-CSRF。具体输入由 service/admin.ts 与 src/secret/schema.ts 定义。admin/list 接收 offset，每次 30 项。read、history、code 使用礼物 id。create 接收草稿，save、publish、enable、disable、archive、bulk-disable 要求对应 revision。apply、revoke、access、reissue 还需绑定对象的一次性重认证。templates、template、remove-template 管理模板。audit、records 返回最近 100 项。backup、validate、restore 需要重新授权。
