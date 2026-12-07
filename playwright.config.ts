import {defineConfig} from '@playwright/test';
export default defineConfig({testDir:'./tests/browser',timeout:90000,workers:2,use:{actionTimeout:7500,navigationTimeout:15000,baseURL:process.env.APP_URL||'http://127.0.0.1:3180',viewport:{width:1440,height:900},channel:process.env.BROWSER_CHANNEL||'chrome',trace:'retain-on-failure'},webServer:{command:'npm run start -- -p 3180',url:'http://127.0.0.1:3180',reuseExistingServer:true,timeout:90000}});

