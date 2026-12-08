import os, sys, subprocess, tempfile, pathlib
import gradio as gr
import edge_tts, asyncio
ROOT=pathlib.Path(os.environ.get('SADTALKER_DIR','SadTalker')).resolve()
async def speech(text,voice,path):
    await edge_tts.Communicate(text,voice).save(path)
def generate(photo,script,voice):
    if not photo or not script.strip(): raise gr.Error('Photo aur script zaroori hain.')
    if not (ROOT/'inference.py').exists(): raise gr.Error('SadTalker backend install nahi hai. README dekhein.')
    work=pathlib.Path(tempfile.mkdtemp(prefix='reelai_'))
    audio=work/'voice.mp3'; wav=work/'voice.wav'; out=work/'results'; out.mkdir()
    asyncio.run(speech(script,voice,audio.as_posix()))
    subprocess.run(['ffmpeg','-y','-i',str(audio),'-ar','16000',str(wav)],check=True,capture_output=True)
    subprocess.run([sys.executable,'inference.py','--driven_audio',str(wav),'--source_image',str(pathlib.Path(photo).resolve()),'--result_dir',str(out),'--still','--preprocess','full'],cwd=ROOT,check=True)
    videos=list(out.glob('*.mp4')) or list(out.rglob('*.mp4'))
    if not videos: raise gr.Error('Backend ne video output nahi diya.')
    final=work/'reel.mp4'
    subprocess.run(['ffmpeg','-y','-i',str(videos[0]),'-vf','scale=720:1280:force_original_aspect_ratio=decrease,pad=720:1280:(ow-iw)/2:(oh-ih)/2','-c:v','libx264','-pix_fmt','yuv420p','-c:a','aac',str(final)],check=True,capture_output=True)
    return str(final)
with gr.Blocks(title='ReelAI Studio') as app:
    gr.Markdown('# ReelAI Studio\nHindi talking photo generator • 9:16 MP4')
    photo=gr.Image(type='filepath',label='Your photo')
    script=gr.Textbox(lines=6,label='Hindi script')
    voice=gr.Dropdown(['hi-IN-MadhurNeural','hi-IN-SwaraNeural'],value='hi-IN-MadhurNeural',label='Voice')
    output=gr.Video(label='Generated reel')
    gr.Button('Generate video',variant='primary').click(generate,[photo,script,voice],output)
app.queue().launch(server_name='0.0.0.0',share=os.environ.get('GRADIO_SHARE')=='1')
