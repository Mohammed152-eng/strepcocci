import fs from 'fs';
import https from 'https';

const url = "https://storage.googleapis.com/store-screenapp-production/vid/67fd5363c64096a680649e54/5763b2cf-39cd-489c-81a3-d12e46789590.mp4?X-Amz-Algorithm=AWS4-HMAC-SHA256&X-Amz-Content-Sha256=UNSIGNED-PAYLOAD&X-Amz-Credential=GOOG1EINEQV5X2QGY62PSZMBMUR7IGGVLKNDB6ABP5GL6O6FKO76DWA2IE3SB%2F20260521%2Fauto%2Fs3%2Faws4_request&X-Amz-Date=20260521T152122Z&X-Amz-Expires=604800&X-Amz-Signature=22c471da2ca9baafdc9b3f64c506473a4c74957c1da1665aa5af2ca461af6977&X-Amz-SignedHeaders=host&response-content-disposition=attachment%3B%20filename%3D%225763b2cf-39cd-489c-81a3-d12e46789590.mp4%22%3B%20filename%2A%3D%20UTF-8%27%27Spain%2520is%2520turning%2520city%2520borders%2520into%2520a%2520livinglung%2520Through%2520the%2520Metropolitan%2520Forestproject%25203.mp4%3B&response-content-type=video%2Fmp4&x-amz-checksum-mode=ENABLED&x-id=GetObject";

const dest = "public/bg_video.mp4";
const file = fs.createWriteStream(dest);

console.log(`Downloading video from ${url} to ${dest}...`);

https.get(url, (response) => {
    if (response.statusCode === 302 || response.statusCode === 301) {
        https.get(response.headers.location, (res) => {
             res.pipe(file);
        });
    } else {
        response.pipe(file);
    }
    
    file.on('finish', () => {
        file.close();
        console.log('Video download complete');
    });
}).on('error', (err) => {
    fs.unlink(dest, () => {});
    console.error('Video download error:', err.message);
});
