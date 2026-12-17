# D1 迁移

独立环境使用 service/staging.json 和 service/wrangler.json。迁移 0001_atelier.sql 已在两个环境应用，不应重复建库或直接运行初始化 SQL。新增迁移使用新的编号并保留历史。

1. 用 npx wrangler d1 migrations list DB --remote --config service/staging.json 查看差异。
2. 本地先运行 npm test，使用隔离 Miniflare 实例。再用 npx wrangler d1 migrations apply DB --remote --config service/staging.json 验证测试库。
3. 检查生产库名称、迁移历史和备份可恢复性。仅在确有未应用迁移时对 service/wrangler.json 执行相同命令。不得以重建、清空、替换数据处理冲突。
4. 回退优先回滚 Worker 并保留向后兼容的表。数据事故先隔离并验证副本，核对撤销记录、已使用码及会话，另行确认恢复范围。
