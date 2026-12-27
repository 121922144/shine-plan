# 闪闪计划：英语音色试听（第一阶段）

在项目根目录执行（Windows / macOS / Linux，Python 3.10+）：

```bash
python -m pip install -r scripts/listening/requirements.txt
python scripts/listening/preview_voices.py
```

打开 public/assets/listening/audio/preview/index.html 即可比较六种候选音色，每种包含同一篇短文及同一道判断题。可用 --force 重新生成，也可用 --output 指定输出目录。失败会重试，已成功的文件默认跳过。生成需要联网访问 Edge 在线语音服务，不需要 API key。候选音色是否可用、服务稳定性及音频使用许可需实际验证；不要把男性候选音色视为真实儿童音色。此阶段不改变现有应用播放器，不发布正式版。试听满意后再实现多角色对话生成与拼接。
