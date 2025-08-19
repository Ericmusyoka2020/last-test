const express = require("express");
const cors = require("cors");
const { spawn } = require("child_process");
const yts = require("yt-search");

const app = express();
app.use(cors());

const PORT = process.env.PORT || 3000;

// ✅ Search videos
app.get("/search", async (req, res) => {
    const query = req.query.q;
    if (!query) return res.json([]);

    try {
        const result = await yts(query);
        const videos = result.videos.slice(0, 12); // Top 12 results
        res.json(videos.map(v => ({
            id: v.videoId,
            title: v.title,
            snippet: { thumbnails: { high: { url: v.thumbnail } } }
        })));
    } catch (err) {
        console.error(err);
        res.status(500).json([]);
    }
});

// ✅ Download MP3/MP4
app.get("/download/:type", async (req, res) => {
    const id = req.query.id;
    const type = req.params.type;
    if (!id) return res.status(400).send("No video ID provided");

    const url = `https://www.youtube.com/watch?v=${id}`;

    // Get video info to use as filename
    let info;
    try {
        info = await yts(url);
    } catch (err) {
        console.error(err);
        return res.status(500).send("Error fetching video info");
    }

    const title = info.videos[0]?.title.replace(/[\/\\?%*:|"<>]/g, '_') || id;
    let args;

    if (type === "mp4") {
        res.setHeader('Content-Disposition', `attachment; filename="${title}.mp4"`);
        res.setHeader('Content-Type', 'video/mp4');
        args = ["-f", "bestvideo+bestaudio", "-o", "-", url];
    } else if (type === "mp3") {
        res.setHeader('Content-Disposition', `attachment; filename="${title}.mp3"`);
        res.setHeader('Content-Type', 'audio/mpeg');
        args = ["-x", "--audio-format", "mp3", "-o", "-", url];
    } else {
        return res.status(400).send("Invalid type");
    }

    // Stream yt-dlp output
    const ytdlp = spawn("yt-dlp", args);

    ytdlp.stdout.pipe(res);
    ytdlp.stderr.on("data", d => console.log(d.toString()));
    ytdlp.on("close", () => console.log("Download finished"));
});

app.listen(PORT, () => console.log(`✅ Server running on port ${PORT}`));
