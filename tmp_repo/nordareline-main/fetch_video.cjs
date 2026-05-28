const https = require('https');

https.get('https://screenapp.io/app/v/7ONym-HS5m', (res) => {
    let data = '';
    res.on('data', chunk => data += chunk);
    res.on('end', () => {
        const match = data.match(/https:\/\/[^"']+\.mp4[^"']*/i);
        if (match) {
            console.log("Found MP4:", match[0]);
        } else {
            console.log("No MP4 found. Let's dump some tags...");
            const videos = data.match(/<video[^>]*>/gi);
            console.log("Videos:", videos);
            const sources = data.match(/<source[^>]*>/gi);
            console.log("Sources:", sources);
            const meta = data.match(/<meta[^>]*og:video[^>]*>/gi);
            console.log("Meta og:video:", meta);
        }
    });
}).on('error', err => console.log('Error:', err.message));
