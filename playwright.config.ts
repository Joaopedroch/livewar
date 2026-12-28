import {defineConfig} from '@playwright/test'

const baseURL=process.env.LIVEWAR_TEST_ORIGIN??'http://127.0.0.1:5173'
if(!['http://127.0.0.1:5173','https://livewar.org'].includes(baseURL))throw Error('Use localhost or livewar.org')
const apple=process.platform==='darwin'
export default defineConfig({
  testDir:'tests/e2e',
  testMatch:'**/*.pw.ts',
  workers:1,
  timeout:50000,
  expect:{timeout:12000},
  reporter:'line',
  use:{
    baseURL,viewport:{width:1440,height:900},
    browserName:'chromium',screenshot:'only-on-failure',
    launchOptions:{args:['--ignore-gpu-blocklist','--enable-webgl',...apple?
      ['--use-gl=angle','--use-angle=metal','--enable-gpu']:['--enable-unsafe-swiftshader']]}
  },
  webServer:baseURL.startsWith('http:')?{
    command:'npm run dev -- --seed',url:baseURL+'/api/health',reuseExistingServer:!process.env.CI,timeout:120000
  }:undefined
})
