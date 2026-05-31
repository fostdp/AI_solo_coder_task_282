const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = 3000;

app.use(cors());
app.use(express.json({ limit: '50mb' }));
app.use(express.static('public'));

const savesDir = path.join(__dirname, 'saves');
if (!fs.existsSync(savesDir)) {
  fs.mkdirSync(savesDir);
}

app.post('/api/save', (req, res) => {
  try {
    const { image, coordinates, iterations, zoom, panX, panY, timestamp, fractalType, juliaCx, juliaCy, colorScheme, coloringAlgorithm } = req.body;
    
    const base64Data = image.replace(/^data:image\/png;base64,/, '');
    const imageFileName = `fractal_${timestamp}.png`;
    const imagePath = path.join(savesDir, imageFileName);
    
    fs.writeFileSync(imagePath, base64Data, 'base64');
    
    const dataFileName = `fractal_${timestamp}.json`;
    const dataPath = path.join(savesDir, dataFileName);
    
    const saveData = {
      timestamp,
      coordinates,
      iterations,
      zoom,
      panX,
      panY,
      fractalType,
      juliaCx,
      juliaCy,
      colorScheme,
      coloringAlgorithm,
      imageFile: imageFileName
    };
    
    fs.writeFileSync(dataPath, JSON.stringify(saveData, null, 2));
    
    res.json({ success: true, message: '保存成功', fileName: imageFileName });
  } catch (error) {
    console.error('保存失败:', error);
    res.status(500).json({ success: false, message: '保存失败' });
  }
});

app.get('/api/saves', (req, res) => {
  try {
    const files = fs.readdirSync(savesDir)
      .filter(file => file.endsWith('.json'))
      .map(file => {
        const content = fs.readFileSync(path.join(savesDir, file), 'utf8');
        return JSON.parse(content);
      })
      .sort((a, b) => b.timestamp - a.timestamp);
    
    res.json({ success: true, saves: files });
  } catch (error) {
    console.error('获取保存列表失败:', error);
    res.status(500).json({ success: false, message: '获取保存列表失败' });
  }
});

app.listen(PORT, () => {
  console.log(`曼德勃罗集分形探索服务运行在 http://localhost:${PORT}`);
});
