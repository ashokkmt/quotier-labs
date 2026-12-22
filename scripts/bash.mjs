import { execFileSync, spawnSync } from 'node:child_process'
import { resolve } from 'node:path'

// Windows' bash.exe on PATH may be WSL. Use the Bash bundled with native Git.
const bash = process.platform === 'win32'
  ? resolve(execFileSync('git', ['--exec-path'], { encoding: 'utf8' }).trim(), '../../../bin/bash.exe')
  : 'bash'
const result = spawnSync(bash, process.argv.slice(2), { stdio: 'inherit' })
if (result.error) throw result.error
process.exitCode = result.status ?? 1
