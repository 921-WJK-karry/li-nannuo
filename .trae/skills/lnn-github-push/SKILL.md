---
name: lnn-github-push
description: 将本项目 git commit 并 push 到 GitHub 仓库 git@github.com:921-WJK-karry/li-nannuo.git（SSH key ssh-ed25519）。Use when the user asks to 提交/commit/push/发布到 GitHub or sync this project to the li-nannuo repository. Do not use for other repositories or HTTPS remotes.
---

# LNN GitHub Push

将当前项目提交并推送到固定远程仓库。

## 目标仓库

- SSH 地址：`git@github.com:921-WJK-karry/li-nannuo.git`
- 认证方式：已配置的 SSH 公钥 `ssh-ed25519 ... 3290985376@qq.com`（无需再设置密钥）

## 执行步骤

1. 若尚无 `.git`：`git init`
2. 检查并设置远程：
   ```powershell
   git remote remove origin   # 仅在 origin 指向其他仓库时
   git remote add origin git@github.com:921-WJK-karry/li-nannuo.git
   ```
3. 暂存全部改动：`git add -A`
4. 提交（提交信息用中文，简述本次改动，不加任何 AI 署名尾注）：
   ```powershell
   git commit -m "<中文提交信息>"
   ```
5. 推送（首次推送或远程有 README 时）：
   ```powershell
   git push -u origin master
   ```
   - 若远程默认分支为 main：`git branch -M main` 后再 push
   - 若推送被拒绝且远程仅有自动生成的 README/LICENSE，先 `git pull origin <branch> --allow-unrelated-histories --no-edit` 再推送
6. 若 SSH 认证失败，运行 `ssh -T git@github.com` 验证密钥，并提示用户检查 `~/.ssh` 配置，不要改为 HTTPS 明文方式。

## 注意

- 提交前遵守项目规范：确认 LNN_prompt.md 已追加本次提示词。
- 提交信息、分支操作不得使用 `--force`，除非用户明确要求。
