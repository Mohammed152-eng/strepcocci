import express from "express";
import path from "path";
import cors from "cors";
import axios from "axios";
import mongoose from "mongoose";
import { createServer as createViteServer } from "vite";
import fs from "fs";

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(cors());

  // Try connecting to MongoDB if URI is provided
  const mongoURI = process.env.MONGODB_URI;

  app.use(express.static('public'));

  if (mongoURI && mongoURI !== "mongodb+srv://<db_username>:<db_password>@cluster0.atlpqa2.mongodb.net/?appName=Cluster0") {
    try {
      await mongoose.connect(mongoURI);
      console.log("Connected to MongoDB successfully");
    } catch (err) {
      console.error("MongoDB connection error:", err);
    }
  }

  // Proxy route for PDFs to avoid CORS issues
  app.get("/api/proxy-papacambridge/:filename", async (req, res) => {
    const filename = req.params.filename;
    if (!filename) {
      return res.status(400).send("Missing filename");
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

    for (const url of urlsToTry) {
      try {
        const response = await axios({
          url: url,
          method: "GET",
          responseType: "arraybuffer",
          timeout: 10000, // 10s timeout per attempt
          headers: {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
            'Accept': 'application/pdf,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8'
          }
        });

        if (response.status === 200 && response.data) {
          const buf = Buffer.from(response.data);
          // Verify is a valid PDF
          if (buf.toString('utf-8', 0, 4) === '%PDF') {
            pdfBuffer = buf;
            break;
          }
        }
      } catch (err: any) {
        // Fallback silently to the next URL
      }
    }

    if (!pdfBuffer) {
      return res.status(502).send("Error: Failed to fetch a valid PDF from any of the configured mirrors.");
    }

    try {
      res.setHeader("Content-Type", "application/pdf");
      res.setHeader("Content-Disposition", `inline; filename="${filename}"`);
      res.setHeader("Content-Length", pdfBuffer.length);
      res.send(pdfBuffer);
    } catch (error) {
      console.error("Error sending PDF via proxy:", error);
      res.status(500).send("Error sending PDF");
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "mpa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    // We should not serve index.html directly from static middleware if we want to intercept and rewrite it,
    // so we handle index.html explicitly, but serve other items with static.
    app.use((req, res, next) => {
      if (req.path === '/' || req.path === '/index.html') {
        const filePath = path.join(distPath, 'index.html');
        if (fs.existsSync(filePath)) {
          let content = fs.readFileSync(filePath, 'utf8');
          const host = req.headers.host || 'cosmic-taffy-443ae9.netlify.app';
          const protocol = (req.headers['x-forwarded-proto'] as string) || req.protocol || 'https';
          content = content.replace(/https:\/\/cosmic-taffy-443ae9\.netlify\.app/g, `${protocol}://${host}`);
          res.setHeader('Content-Type', 'text/html');
          return res.send(content);
        }
      }
      next();
    });
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      const filePath = path.join(distPath, 'index.html');
      if (fs.existsSync(filePath)) {
        let content = fs.readFileSync(filePath, 'utf8');
        const host = req.headers.host || 'cosmic-taffy-443ae9.netlify.app';
        const protocol = (req.headers['x-forwarded-proto'] as string) || req.protocol || 'https';
        content = content.replace(/https:\/\/cosmic-taffy-443ae9\.netlify\.app/g, `${protocol}://${host}`);
        res.setHeader('Content-Type', 'text/html');
        return res.send(content);
      }
      res.status(404).send('Not Found');
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
