import axios from "axios";

export const handler = async (event) => {
  try {
    const filename = event.queryStringParameters?.file || event.path.split('/').pop();
    if (!filename) {
      return { statusCode: 400, body: "Missing filename" };
    }

    const urlsToTry: string[] = [];
    const match = filename.match(/^(\d{4})_([smw])(\d{2})_qp_\d+\.pdf$/);

    if (match) {
      const code = match[1];
      const session = match[2];
      const yr = match[3];

      const fullYear = "20" + yr;
      let monthStr = "";
      if (session === "s") monthStr = "May-June";
      else if (session === "w") monthStr = "October-November";
      else if (session === "m") monthStr = "February-March";

      const subjectMapBest: Record<string, string> = {
        "0610": "cambridge-igcse/biology-0610",
        "0620": "cambridge-igcse/chemistry-0620",
        "0653": "cambridge-igcse/science-combined-0653",
        "0455": "cambridge-igcse/economics-0455",
        "0625": "cambridge-igcse/physics-0625",
        "9700": "cambridge-international-a-level/biology-9700",
        "9701": "cambridge-international-a-level/chemistry-9701",
        "9702": "cambridge-international-a-level/physics-9702",
      };

      const subjectMapCo: Record<string, string> = {
        "0610": "IGCSE/Biology-0610",
        "0620": "IGCSE/Chemistry-0620",
        "0653": "IGCSE/Science-Combined-0653",
        "0455": "IGCSE/Economics-0455",
        "0625": "IGCSE/Physics-0625",
        "9700": "A-Level/Biology-9700",
        "9701": "A-Level/Chemistry-9701",
        "9702": "A-Level/Physics-9702",
      };

      // Priority 1: BestExamHelp via Codetabs (bypasses Cloudflare brilliantly and is very fast)
      if (subjectMapBest[code]) {
        const bestHelpUrl = `https://bestexamhelp.com/exam/${subjectMapBest[code]}/${fullYear}/${filename}`;
        urlsToTry.push(`https://api.codetabs.com/v1/proxy/?quest=${encodeURIComponent(bestHelpUrl)}`);
        urlsToTry.push(bestHelpUrl);
      }

      // Priority 2: Pastpapers.co via Codetabs or direct
      if (subjectMapCo[code]) {
        const coUrl = `https://pastpapers.co/cie/${subjectMapCo[code]}/${fullYear}-${monthStr}/${filename}`;
        urlsToTry.push(`https://api.codetabs.com/v1/proxy/?quest=${encodeURIComponent(coUrl)}`);
        urlsToTry.push(coUrl);
      }
    }

    // Always fallback to papacambridge direct, or allorigins as a ultimate backup
    const papaUrl = `https://pastpapers.papacambridge.com/directories/CAIE/CAIE-pastpapers/upload/${filename}`;
    urlsToTry.push(`https://api.codetabs.com/v1/proxy/?quest=${encodeURIComponent(papaUrl)}`);
    urlsToTry.push(papaUrl);
    urlsToTry.push(`https://api.allorigins.win/raw?url=${encodeURIComponent(papaUrl)}`);

    let pdfBuffer: Buffer | null = null;
    let successfulUrl = "";

    for (const url of urlsToTry) {
      try {
        const response = await axios({
          url: url,
          method: "GET",
          responseType: "arraybuffer",
          timeout: 10000, // 10 seconds timeout per attempt
          headers: {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
          }
        });

        if (response.status === 200 && response.data) {
          const buf = Buffer.from(response.data);
          // Check if response has PDF magic bytes: "%PDF"
          if (buf.toString('utf-8', 0, 4) === '%PDF') {
            pdfBuffer = buf;
            successfulUrl = url;
            break;
          }
        }
      } catch (err: any) {
        // Fallback silently to the next URL
      }
    }

    if (!pdfBuffer) {
      return {
        statusCode: 502,
        body: "Error: Failed to fetch a valid PDF from any of the configured mirrors."
      };
    }

    return {
      statusCode: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `inline; filename="${filename}"`
      },
      body: pdfBuffer.toString('base64'),
      isBase64Encoded: true
    };
  } catch (error: any) {
    console.error(error);
    return {
      statusCode: 500,
      body: `Error fetching PDF: ${error.message}`
    };
  }
};
