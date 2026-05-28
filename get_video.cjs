const puppeteer = require('puppeteer');
(async () => {
    const browser = await puppeteer.launch({ args: ['--no-sandbox', '--disable-setuid-sandbox'] });
    const page = await browser.newPage();
    await page.goto('https://screenapp.io/app/v/7ONym-HS5m', { waitUntil: 'networkidle2' });
    const videoSrc = await page.evaluate(() => {
        const vid = document.querySelector('video');
        return vid ? (vid.src || (vid.querySelector('source') && vid.querySelector('source').src)) : null;
    });
    console.log("VIDEO:", videoSrc);
    await browser.close();
})();
