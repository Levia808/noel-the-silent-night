import {defineConfig} from 'vite'
import {fileURLToPath} from 'node:url'
const file=(name:string)=>fileURLToPath(new URL(name,import.meta.url))
export default defineConfig({publicDir:'../public',build:{chunkSizeWarningLimit:1600,
  rolldownOptions:{input:[file('index.html'),file('preview.html')]}}})
