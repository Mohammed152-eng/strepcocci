import fs from 'fs';
import https from 'https';

const url = "https://storage.googleapis.com/store-screenapp-production/vid/67fd5363c64096a680649e54/5763b2cf-39cd-489c-81a3-d12e46789590.mp4?X-Amz-Algorithm=AWS4-HMAC-SHA256&X-Amz-Content-Sha256=UNSIGNED-PAYLOAD&X-Amz-Credential=GOOG1EINEQV5X2QGY62PSZMBMUR7IGGVLKNDB6ABP5GL6O6FKO76DWA2IE3SB%2F20260528%2Fauto%2Fs3%2Faws4_request&X-Amz-Date=20260528T140757Z&X-Amz-Expires=604800&X-Amz-Signature=fc6738852856218d71ec5ab6ec458a1715b8d3d6d7b6b3c9d089a58a16cfb9f8&X-Amz-SignedHeaders=host&response-content-disposition=attachment%3B%20filename%3D%225763b2cf-39cd-489c-81a3-d12e46789590.mp4%22%3B%20filename%2A%3D%20UTF-8%27%27Spain%2520is%2520turning%2520city%2520borders%2520into%2520a%2520livinglung%2520Through%2520the%2520Metropolitan%2520Forestproject%25203.mp4%3B&response-content-type=video%2Fmp4&x-amz-checksum-mode=ENABLED&x-id=GetObject";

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
