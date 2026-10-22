#!/usr/bin/env python3
import os
import subprocess
from PIL import Image

def generate():
    os.makedirs('icons/splash', exist_ok=True)
    
    # 1. Create maskable SVG with full-bleed background and safe-zone content
    maskable_svg = """<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="100%" height="100%">
  <defs>
    <linearGradient id="bgGrad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#0a84ff" />
      <stop offset="100%" stop-color="#0066cc" />
    </linearGradient>
    <linearGradient id="sparkGrad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#ffffff" />
      <stop offset="100%" stop-color="#e0f2fe" />
    </linearGradient>
    <filter id="glow" x="-20%" y="-20%" width="140%" height="140%">
      <feGaussianBlur stdDeviation="6" result="blur" />
      <feComposite in="SourceGraphic" in2="blur" operator="over" />
    </filter>
  </defs>

  <!-- Full-bleed background for maskable and apple-touch-icon -->
  <rect x="0" y="0" width="512" height="512" fill="url(#bgGrad)" />

  <!-- Brain & Spark Synaptic Structure centered in safe area -->
  <g transform="translate(256,256) scale(0.8)" filter="url(#glow)">
    <path d="M -30,-120 C -90,-120 -150,-80 -150,-20 C -150,20 -120,50 -120,80 C -120,120 -80,140 -30,140 C -25,140 -20,135 -20,120 C -20,-100 -25,-120 -30,-120 Z" 
          fill="none" stroke="url(#sparkGrad)" stroke-width="20" stroke-linecap="round" stroke-linejoin="round" />
    <path d="M 30,-120 C 90,-120 150,-80 150,-20 C 150,20 120,50 120,80 C 120,120 80,140 30,140 C 25,140 20,135 20,120 C 20,-100 25,-120 30,-120 Z" 
          fill="none" stroke="url(#sparkGrad)" stroke-width="20" stroke-linecap="round" stroke-linejoin="round" />
    <path d="M -80,-50 C -50,-50 -40,-20 -70,0 C -100,20 -80,60 -50,60" 
          fill="none" stroke="url(#sparkGrad)" stroke-width="16" stroke-linecap="round" opacity="0.9" />
    <path d="M 80,-50 C 50,-50 40,-20 70,0 C 100,20 80,60 50,60" 
          fill="none" stroke="url(#sparkGrad)" stroke-width="16" stroke-linecap="round" opacity="0.9" />
    <circle cx="0" cy="-60" r="14" fill="#ffffff" />
    <circle cx="0" cy="10" r="16" fill="#ffffff" />
    <circle cx="0" cy="80" r="14" fill="#ffffff" />
    <line x1="0" y1="-46" x2="0" y2="-6" stroke="#ffffff" stroke-width="6" stroke-linecap="round" />
    <line x1="0" y1="26" x2="0" y2="66" stroke="#ffffff" stroke-width="6" stroke-linecap="round" />
    <line x1="-12" y1="-60" x2="-55" y2="-50" stroke="rgba(255,255,255,0.7)" stroke-width="4" stroke-linecap="round" stroke-dasharray="4,4" />
    <line x1="12" y1="-60" x2="55" y2="-50" stroke="rgba(255,255,255,0.7)" stroke-width="4" stroke-linecap="round" stroke-dasharray="4,4" />
    <line x1="-14" y1="10" x2="-60" y2="10" stroke="rgba(255,255,255,0.7)" stroke-width="4" stroke-linecap="round" stroke-dasharray="4,4" />
    <line x1="14" y1="10" x2="60" y2="10" stroke="rgba(255,255,255,0.7)" stroke-width="4" stroke-linecap="round" stroke-dasharray="4,4" />
  </g>
</svg>"""

    with open('icons/icon-maskable.svg', 'w') as f:
        f.write(maskable_svg)

    # Render maskable SVG using qlmanage
    subprocess.run(['qlmanage', '-t', '-s', '512', '-o', '/tmp', 'icons/icon-maskable.svg'], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    maskable_512 = Image.open('/tmp/icon-maskable.svg.png').convert('RGB')
    maskable_512.save('icons/icon-maskable-512.png', 'PNG')
    
    maskable_192 = maskable_512.resize((192, 192), Image.Resampling.LANCZOS)
    maskable_192.save('icons/icon-maskable-192.png', 'PNG')

    apple_touch = maskable_512.resize((180, 180), Image.Resampling.LANCZOS)
    apple_touch.save('icons/apple-touch-icon.png', 'PNG')
    print("Rendered maskable icons and apple-touch-icon successfully.")

    # Render original icon.svg with rounded corners for splash screen center
    subprocess.run(['qlmanage', '-t', '-s', '512', '-o', '/tmp', 'icons/icon.svg'], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    brand_icon = Image.open('/tmp/icon.svg.png').convert('RGBA')

    # Devices configuration for iOS Splash screens
    # (name, width, height, icon_size)
    screens = [
        ('1290x2796', 1290, 2796, 280), # iPhone 16/15/14 Pro Max
        ('1179x2556', 1179, 2556, 260), # iPhone 16/15/14 Pro
        ('1170x2532', 1170, 2532, 260), # iPhone 16/15/14/13/12
        ('1284x2778', 1284, 2778, 270), # iPhone 14 Plus / 13 Pro Max
        ('1242x2688', 1242, 2688, 260), # iPhone 11 Pro Max / XS Max
        ('828x1792',   828, 1792, 190), # iPhone 11 / XR
        ('750x1334',   750, 1334, 170), # iPhone SE / 8
        ('2048x2732', 2048, 2732, 360), # iPad Pro 12.9
        ('1668x2388', 1668, 2388, 320), # iPad Pro 11
    ]

    dark_bg = (18, 18, 20)      # #121214
    light_bg = (250, 250, 250)  # #fafafa

    for name, w, h, icon_s in screens:
        resized_icon = brand_icon.resize((icon_s, icon_s), Image.Resampling.LANCZOS)
        icon_x = (w - icon_s) // 2
        icon_y = (h - icon_s) // 2 - int(h * 0.03) # slightly above center for visual balance

        # Dark splash
        dark_img = Image.new('RGB', (w, h), dark_bg)
        dark_img.paste(resized_icon, (icon_x, icon_y), resized_icon)
        dark_img.save(f'icons/splash/splash-dark-{name}.png', 'PNG', optimize=True)

        # Light splash
        light_img = Image.new('RGB', (w, h), light_bg)
        light_img.paste(resized_icon, (icon_x, icon_y), resized_icon)
        light_img.save(f'icons/splash/splash-light-{name}.png', 'PNG', optimize=True)

    print("All splash screens generated successfully.")

if __name__ == '__main__':
    generate()
