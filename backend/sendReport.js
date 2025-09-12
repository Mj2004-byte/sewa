const fs = require('fs');
const path = require('path');
const axios = require('axios');
const FormData = require('form-data');

async function sendLatestFile() {
  try {
    const uploadDir = path.join(__dirname, "uploads");
    const files = fs.readdirSync(uploadDir);
    if (!files.length) return console.error("❌ No files found");

    // pick latest
    const latestFile = files.map(f => ({
      name: f,
      time: fs.statSync(path.join(uploadDir, f)).mtime.getTime()
    }))
    .sort((a, b) => b.time - a.time)[0].name;

    const filePath = path.join(uploadDir, latestFile);
    console.log("📤 Sending latest file:", latestFile);

    const form = new FormData();
    form.append("image", fs.createReadStream(filePath));
    form.append("locationName", "Test Location");
    form.append("phone", "9999999999");
    form.append("timestamp", new Date().toISOString());

    const res = await axios.post("http://localhost:3001/api/report", form, {
      headers: form.getHeaders()
    });

    console.log("✅ Response:", res.data);
  } catch (err) {
    if (err.response) {
      console.error("❌ Error response:", err.response.data);
    } else {
      console.error("❌ Error:", err.message);
    }
  }
}

sendLatestFile();

