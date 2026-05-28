import fs from 'fs';
import https from 'https';
import path from 'path';

const GITHUB_URL = 'https://raw.githubusercontent.com/ZiedDev/mcq-mate/master/';
const IMAGE_PATHS = [
    'src/media/images/al_biology.webp',
    'src/media/images/al_chemistry.webp',
    'src/media/images/al_physics.webp',
    'src/media/images/ol_biology.webp',
    'src/media/images/ol_chemistry.webp',
    'src/media/images/ol_combined.webp',
    'src/media/images/ol_economics.webp',
    'src/media/images/ol_physics.webp',
    'src/media/images/cr_biology.webp',
    'src/media/images/cr_chemistry.webp',
    'src/media/images/cr_combined.webp',
    'src/media/images/cr_physics.webp',
    'src/media/images/icon/icon-x512.png',
];

// Add random images
for (let i = 1; i <= 14; i++) {
    IMAGE_PATHS.push(`src/media/images/Random/${i}.webp`);
}

async function download(url, dest) {
    return new Promise<void>((resolve, reject) => {
        const dir = path.dirname(dest);
        if (!fs.existsSync(dir)) {
            fs.mkdirSync(dir, { recursive: true });
        }
        const file = fs.createWriteStream(dest);
        https.get(url, (response) => {
            if (response.statusCode !== 200) {
                reject(new Error(`Failed to download ${url}: ${response.statusCode}`));
                return;
            }
            response.pipe(file);
            file.on('finish', () => {
                file.close();
                resolve();
            });
        }).on('error', (err) => {
            fs.unlink(dest, () => {});
            reject(err);
        });
    });
}

async function main() {
    for (const imgPath of IMAGE_PATHS) {
        const url = GITHUB_URL + imgPath;
        
        // Download to public/ (for runtime static access)
        const publicDest = path.join(process.cwd(), 'public', imgPath.replace('src/', ''));
        
        // Download to src/ (for Vite bundling)
        const srcDest = path.join(process.cwd(), imgPath);

        console.log(`Downloading ${url}...`);
        try {
            await download(url, publicDest);
            await download(url, srcDest);
            console.log(`Success: ${imgPath}`);
        } catch (err) {
            console.error(`Error downloading ${imgPath}: ${err.message}`);
        }
    }
    
    // Also download the specific logo for the loading screen
    const logoUrl = GITHUB_URL + 'src/media/images/icon/icon-x512.png';
    const logoDest = path.join(process.cwd(), 'public/media/images/icon/logo-custom.webp'); // Overwrite the temp one with official one
    const logoSrcDest = path.join(process.cwd(), 'src/media/images/icon/icon-x512.png');
    
    try {
        await download(logoUrl, logoDest);
        await download(logoUrl, logoSrcDest);
        console.log('Official logo downloaded successfully');
    } catch (err) {
        console.error('Error downloading official logo:', err.message);
    }
}

main();
