import torch
import os
import matplotlib.pyplot as plt
import numpy as np
import io
import sys
# import joblib
import torchvision.transforms as T
from PIL import Image
from safetensors.torch import load_file

# Point Python to look INSIDE the InstantDrag folder for the custom modules
sys.path.append("./InstantDrag") 

from flowgen.models import UnetGenerator
from flowdiffusion.pipeline import FlowDiffusionPipeline

DEBUG_DIR = "debug_flows"
if not os.path.exists(DEBUG_DIR):
    os.makedirs(DEBUG_DIR)

# Global variables
device = "cuda" if torch.cuda.is_available() else "cpu"
flowgen = None
pipe = None

def load_models():
    global flowgen, pipe
    
    # 1. Load FlowGen (Math for the drag)
    flowgen = UnetGenerator(input_nc=5, output_nc=2)
    state_dict = load_file("weights/flowgen_config2.safetensors")
    flowgen.load_state_dict(state_dict)
    flowgen = flowgen.to(device)
    flowgen.eval()
    
    # 2. Load FlowDiffusion (The painting engine)
    pipe = FlowDiffusionPipeline.from_pretrained(
        "weights/flowdiffusion",
        torch_dtype=torch.float16
    ).to(device)

    pipe.safety_checker = None

    # m= [flowgen, pipe ]
    # joblib.dump(m, 'model.pkl')

    # model = joblib.load('model.pkl')
    # flowgen = model[0]
    # pipe = model[1]
    # --- STABILITY FIX: Force VAE to Float32 ---
    # This prevents the "scattered" pixel bug common in local 16-bit runs
    # pipe.vae.to(dtype=torch.float32) 

def match_color_distribution(source, target, strength=0.5):
    """
    Match target image colors to source using mean/std normalization
    strength: 0.0 = no correction, 1.0 = full correction
    """
    source_arr = np.array(source).astype(np.float32)
    target_arr = np.array(target).astype(np.float32)
    
    # Calculate mean and std for each RGB channel
    for channel in range(3):
        source_mean = source_arr[:,:,channel].mean()
        source_std = source_arr[:,:,channel].std()
        
        target_mean = target_arr[:,:,channel].mean()
        target_std = target_arr[:,:,channel].std()
        
        # Normalize target to match source distribution
        if target_std > 0:
            normalized = (target_arr[:,:,channel] - target_mean) / target_std
            normalized = normalized * source_std + source_mean
            
            # Blend between original and corrected (NEW!)
            target_arr[:,:,channel] = (1 - strength) * target_arr[:,:,channel] + strength * normalized
    
    # Clip to valid range
    target_arr = np.clip(target_arr, 0, 255).astype(np.uint8)
    
    return Image.fromarray(target_arr)


def blend_with_original(source, target, blend_ratio=0.15):
    """
    Blend a small percentage of original image back in
    """
    source_arr = np.array(source).astype(np.float32)
    target_arr = np.array(target).astype(np.float32)
    
    blended = (1 - blend_ratio) * target_arr + blend_ratio * source_arr
    blended = np.clip(blended, 0, 255).astype(np.uint8)
    
    return Image.fromarray(blended)



def process_image(image_bytes, points):
    global flowgen, pipe
    
    # 1. Load and prepare image
    image = Image.open(io.BytesIO(image_bytes)).convert("RGB")
    # Colab standard: 512x512 with high-quality resampling
    image = image.resize((512, 512), resample=Image.LANCZOS) 
    
    # --- DISCUSSED FIX: 3-Channel RGB Normalization ---
    transform = T.Compose([
        T.Resize((256, 256)),
        T.ToTensor(),
        T.Normalize([0.5, 0.5, 0.5], [0.5, 0.5, 0.5]) 
    ])
    img_tensor = transform(image).unsqueeze(0).to(device)
    
# 2. Create Drag Map (Tensors use [Row, Col] which is [Y, X])
    drag_map = torch.zeros(1, 2, 256, 256).to(device)
    for sx, sy, tx, ty in points:
        # Scale to 256
        sx256, sy256 = (sx * 256 / 512), (sy * 256 / 512)
        tx256, ty256 = (tx * 256 / 512), (ty * 256 / 512)
        
        # Tensor Indexing: [Batch, Channel, Y, X]
        # Use .clamp_ to ensure we stay within the 256x256 boundary
        r = int(round(max(0, min(255, sy256))))
        c = int(round(max(0, min(255, sx256))))
        
        drag_map[0, 0, r, c] = (tx256 - sx256) / 256.0 # Horizontal Delta
        drag_map[0, 1, r, c] = (ty256 - sy256) / 256.0 # Vertical Delta
    flowgen_input = torch.cat([img_tensor, drag_map], dim=1)
    
    # 3. Generate Optical Flow
    with torch.no_grad():
        flow = flowgen(flowgen_input)
        
    # --- START COLAB DEBUG VISUALIZER (Your Exact Math) ---
    flow_np = flow[0].float().cpu().numpy()
    dx = flow_np[0]
    dy = flow_np[1]
    H, W = dx.shape
    y, x = np.mgrid[0:H, 0:W]

    # Downsample grid
    step = 4
    x_ds = x[::step, ::step]
    y_ds = y[::step, ::step]
    dx_ds = dx[::step, ::step]
    dy_ds = dy[::step, ::step]

    # Amplify flow for visibility (USING YOUR SCALE FACTOR 60)
    scale_factor = 60
    dx_ds *= scale_factor
    dy_ds *= scale_factor

    plt.figure(figsize=(6,6))

    # Blue flow vectors
    plt.quiver(
        x_ds, y_ds,
        dx_ds, dy_ds,
        color='blue',
        angles='xy',
        scale_units='xy',
        scale=1
    )

    plt.gca().invert_yaxis()

    # --- FINAL ALIGNMENT FIX ---
    for sx, sy, tx, ty in points:
        # Use the same scaling as the tensor creation to ensure parity
        # W and H are the dimensions of the flow tensor (256, 256)
        sx_flow = (sx * W) / 512.0
        sy_flow = (sy * H) / 512.0
        tx_flow = (tx * W) / 512.0
        ty_flow = (ty * H) / 512.0

        plt.quiver(
            sx_flow, sy_flow,            # Exact start point
            tx_flow - sx_flow,           # Delta X
            ty_flow - sy_flow,           # Delta Y
            color='red',
            angles='xy',
            scale_units='xy',
            scale=1,
            width=0.015,
            zorder=10                    # Force to front
        )

    plt.title("2-Vector Rotation: Flow Field + Drag Arrows")
    plt.axis("off")
    
    # Save to local folder instead of .show() to prevent server freezing
    flow_path = os.path.join(DEBUG_DIR, "latest_flow_map.png")
    plt.savefig(flow_path, bbox_inches='tight', pad_inches=0)
    plt.close()
    # --- END COLAB DEBUG VISUALIZER ---

    # 4. Generate Final Image with Stability Check
    flow_scaled = torch.nn.functional.interpolate(
        flow, size=(64, 64), mode="bilinear", align_corners=False
    )
    
    # flow_scaled = flow_scaled * 0.5
    flow_scaled=torch.clamp(flow_scaled,-1,1)
    flow_scaled = flow_scaled.to(dtype=pipe.unet.dtype)
    # Use autocast and no_grad for inference stability
    with torch.no_grad(), torch.amp.autocast('cuda'):
        result = pipe(
            image=image,
            flow=flow_scaled,
            num_inference_steps=50,
            image_guidance_scale=9.0,
            flow_guidance_scale=2.0
            # negative_prompt="blurry, distorted, deformed face, low quality"
        )
    
    edited_image = result.images[0]
    
    # After generating edited_image:
    edited_image = match_color_distribution(image, edited_image, strength= 0.5)
    edited_image = blend_with_original(image, edited_image, blend_ratio=0.15)

    # Create a 1x2 grid to show Original vs Edited
    fig, axes = plt.subplots(1, 2, figsize=(10, 5))
    
    # Plot Original
    axes[0].imshow(image)
    axes[0].set_title("Original Image")
    axes[0].axis("off")
    
    # Plot Edited
    axes[1].imshow(edited_image)
    axes[1].set_title("Edited Image")
    axes[1].axis("off")
    
    # Save it to your debug folder
    comp_path = os.path.join(DEBUG_DIR, "latest_comparison.png")
    plt.savefig(comp_path, bbox_inches='tight', pad_inches=0.1)
    plt.close()
    print(f"Saved debug comparison to: {comp_path}")

    # 5. Return high-quality bytes
    img_byte_arr = io.BytesIO()
    edited_image.save(img_byte_arr, format='JPEG', quality=100)
    return img_byte_arr.getvalue()