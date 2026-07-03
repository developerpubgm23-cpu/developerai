import asyncio
import logging
import json
import base64
import html
import io
import os
import time
import zipfile
import aiosqlite
import openai
import subprocess
from datetime import datetime, timedelta
from pathlib import Path
from typing import Optional, Dict, List

try:
    from dotenv import load_dotenv
    load_dotenv()
except ImportError:
    pass

import aiohttp
from aiogram import Bot, Dispatcher, types, F
from aiogram.client.default import DefaultBotProperties
from aiogram.exceptions import TelegramBadRequest
from aiogram.filters import Command, CommandStart, StateFilter
from aiogram.fsm.context import FSMContext
from aiogram.fsm.state import State, StatesGroup
from aiogram.fsm.storage.memory import MemoryStorage
from aiogram.types import (
    CallbackQuery, InlineKeyboardButton,
    InlineKeyboardMarkup, Message, WebAppInfo,
)
from aiogram.webhook.aiohttp_server import SimpleRequestHandler, setup_application
from aiohttp import web
try:
    from playwright.async_api import async_playwright
except ImportError:
    async_playwright = None

# ================================================================
#                       KONFIGURATSIYA
# ================================================================

BOT_TOKEN           = (
    os.getenv("BOT_TOKEN", "8750252926:AAGVszJxv7KRQnG23zNAd0tdXFBLwpxYb9Q")
    or os.getenv("TELEGRAM_BOT_TOKEN", "8750252926:AAGVszJxv7KRQnG23zNAd0tdXFBLwpxYb9Q")
    or os.getenv("TELEGRAM_BOT_token", "8750252926:AAGVszJxv7KRQnG23zNAd0tdXFBLwpxYb9Q")
    or "8750252926:AAGVszJxv7KRQnG23zNAd0tdXFBLwpxYb9Q"
)
BOT_WEBHOOK_SECRET  = os.getenv("BOT_WEBHOOK_SECRET", "")
ADMIN_IDS: List[int] = [7794276843]
DB_PATH             = "developer_ai.db"

CUSTOM_EMOJI = {
    "hello": "5472055112702629499",
    "bot": "5258093637450866522",
    "message": "5326040483930073227",
    "lang": "5343789187172670307",
    "history": "5449800082528434250",
    "file": "5433653135799228968",
    "image": "5429187662596561219",
    "server": "5445284980978621387",
    "free": "5841267724285646096",
    "stats": "6068962426185848828",
    "trash": "5258130763148172425",
    "vip": "5260462393518994614",
    "settings": "5895592588064328942",
    "team": "4909043075529048789",
    "loading": "5389019921558563669",
}

BTN = {
    "hello": "👋", "bot": "🤖", "message": "✉️", "lang": "🌐",
    "history": "🤩", "file": "📁", "image": "📷", "server": "🚀",
    "free": "🆓", "stats": "▪️", "trash": "🗑", "vip": "🤴",
    "settings": "⚙️", "team": "👥", "loading": "♾️",
}

def ce(key: str, fallback: str) -> str:
    emoji_id = CUSTOM_EMOJI.get(key)
    if not emoji_id:
        return fallback
    return f'<tg-emoji emoji-id="{emoji_id}">{fallback}</tg-emoji>'

def ikb(
    text: str,
    *,
    callback_data: str | None = None,
    url: str | None = None,
    web_app: WebAppInfo | None = None,
    emoji_key: str | None = None,
    style: str | None = None,  # Telegram API qabul qilmaydi, ignored
) -> InlineKeyboardButton:
    data = {"text": text}
    if callback_data is not None:
        data["callback_data"] = callback_data
    if url is not None:
        data["url"] = url
    if web_app is not None:
        data["web_app"] = web_app
    if emoji_key and emoji_key in CUSTOM_EMOJI:
        data["icon_custom_emoji_id"] = CUSTOM_EMOJI[emoji_key]
    # style — Telegram Bot API da mavjud emas, shu sababli o'tkazib yuboriladi
    return InlineKeyboardButton(**data)

# ── Dashboard URL (Deploy WebApp) ────────────────────────────────
DASHBOARD_URL = "https://developeraiserver.lovable.app"

# ── Webhook sozlamalari ──────────────────────────────────────────
WEBHOOK_HOST = os.getenv("WEBHOOK_HOST", "")
WEBHOOK_PATH = f"/webhook/{BOT_WEBHOOK_SECRET}"
HOST         = "0.0.0.0"
PORT         = int(os.getenv("PORT", 8443))

# ── Groq API ─────────────────────────────────────────────────────
GROQ_API_KEY = os.getenv("GROQ_API_KEY", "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")
GROQ_BASE    = "https://api.groq.com/openai/v1"

# ── Google Gemini API ─────────────────────────────────────────────
GEMINI_API_KEY       = os.getenv("GEMINI_API_KEY", "")
GEMINI_IMG_URL       = "https://generativelanguage.googleapis.com/v1beta/models/imagen-4.0-generate-001:predict"
GEMINI_FLASH_IMG_URL = "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-image-generation:generateContent"

# ── OpenAI API (audio transcription uchun) ───────────────────────
OPENAI_API_KEY          = os.getenv("OPENAI_API_KEY", "")
OPENAI_IMAGE_MODEL      = "gpt-image-1"
OPENAI_TRANSCRIBE_MODEL = "whisper-1"
OPENAI_CHAT_MODEL       = "gpt-4o-mini"
openai.api_key          = OPENAI_API_KEY

# ── ModelsLab API (rasm + video generatsiya) ─────────────────────
# Hujjatlar:
#   Rasm:  https://modelslab.com/models/alibaba_cloud/qwen-image-2.0-pro-text-to-image/api
#   Video: https://modelslab.com/models/alibaba_cloud/happyhorse-1.0-t2v/api
MODELSLAB_API_KEY = os.getenv(
    "MODELSLAB_API_KEY",
    "",
)
MODELSLAB_IMG_URL = "https://modelslab.com/api/v7/images/text-to-image"
MODELSLAB_VID_URL = "https://modelslab.com/api/v7/video-fusion/text-to-video"

# Eski API kalitlari endi ishlatilmaydi (eski kod bilan moslik uchun bo'sh):
TOGETHER_API_KEY = ""
HF_API_KEY = ""
MODELSLAB_API_KEY = MODELSLAB_API_KEY  # Eski tekshiruvlar uchun (truthy)

# ── Default rasm sozlamalari (foydalanuvchi har birini bot ichida o'zgartira oladi) ──
DEFAULT_IMG_SETTINGS = {
    "model_id":            "qwen-image-2.0-pro-t2i",
    "width":               1600,
    "height":              900,
    "samples":             1,
    "num_inference_steps": 30,
    "guidance_scale":      7.5,
    "safety_checker":      True,
    "enhance_prompt":      True,
    "negative_prompt":     "low quality, blurry",
}

# ── Default video sozlamalari ──
DEFAULT_VID_SETTINGS = {
    "model_id":            "veo-3.1-lite-t2v",
    "width":               512,
    "height":              512,
    "num_frames":          25,
    "num_inference_steps": 30,
    "guidance_scale":      7.0,
    "fps":                 8,
    "negative_prompt":     "low quality, blurry",
}

# Ruxsat etilgan tezkor variantlar (sozlamalar menyusi uchun)
IMG_SIZE_PRESETS  = [(512,512),(768,768),(1024,1024),(1280,720),(720,1280),(1792,1024),(1024,1792)]
VID_SIZE_PRESETS  = [(384,384),(512,512),(640,384),(384,640),(768,512),(512,768)]
STEPS_PRESETS     = [20, 30, 50, 75]
GUIDANCE_PRESETS  = [5.0, 7.5, 10.0, 12.0]
SAMPLES_PRESETS   = [1, 2, 3, 4]
FRAMES_PRESETS    = [16, 25, 40, 60]
FPS_PRESETS       = [6, 8, 12, 24]

# ── Checkout.uz ──────────────────────────────────────────────────
CHECKOUT_KEY  = os.getenv("CHECKOUT_KEY", "")
CHECKOUT_BASE = "https://checkout.uz/api/v1"

# ── Sticker ID lar ───────────────────────────────────────────────
STICKER_IDS = {
    "welcome":   "",
    "celebrate": "",
    "error":     "",
}

# ================================================================
#                       MODELLAR
# ================================================================

GROQ_MODELS: Dict[str, dict] = {
    "llama3_70b": {
        "id":   "llama-3.3-70b-versatile",
        "name": "🦙 LLaMA 3.3 70B",
        "desc": "Kuchli va universal (280 t/s)",
        "plan": "free",
        "supports_system": True,
    },
    "llama3_8b": {
        "id":   "llama-3.1-8b-instant",
        "name": "⚡ LLaMA 3.1 8B",
        "desc": "Eng tez (560 t/s)",
        "plan": "free",
        "supports_system": True,
    },
    "llama4_scout": {
        "id":   "meta-llama/llama-4-scout-17b-16e-instruct",
        "name": "🦙 LLaMA 4 Scout 17B",
        "desc": "Eng yangi, multimodal (750 t/s)",
        "plan": "premium",
        "supports_system": True,
    },
    "gpt_oss_120b": {
        "id":   "openai/gpt-oss-120b",
        "name": "🤖 GPT OSS 120B",
        "desc": "OpenAI open-weight, veb qidirish (500 t/s)",
        "plan": "premium",
        "supports_system": True,
    },
    "gpt_oss_20b": {
        "id":   "openai/gpt-oss-20b",
        "name": "⚡ GPT OSS 20B",
        "desc": "Eng tez OpenAI modeli (1000 t/s)",
        "plan": "free",
        "supports_system": True,
    },
    "qwen3_32b": {
        "id":   "qwen/qwen3-32b",
        "name": "🌊 Qwen 3 32B",
        "desc": "Ko'p tilli, mantiqiy (400 t/s)",
        "plan": "free",
        "supports_system": True,
    },
    "compound": {
        "id":   "groq/compound",
        "name": "🔬 Groq Compound",
        "desc": "Veb qidirish + kod ijrosi (450 t/s)",
        "plan": "professional",
        "supports_system": True,
    },
    "compound_mini": {
        "id":   "groq/compound-mini",
        "name": "🔬 Groq Compound Mini",
        "desc": "Yengil veb qidirish (450 t/s)",
        "plan": "premium",
        "supports_system": True,
    },
}

DEFAULT_MODEL = "gpt_oss_20b"

# ================================================================
#                       TOOLS FOR AI AGENT
# ================================================================

TOOLS = [
    {
        "type": "function",
        "function": {
            "name": "run_terminal_command",
            "description": "Run a command in the terminal and return the output. Use for system tasks, file operations, installations, etc.",
            "parameters": {
                "type": "object",
                "properties": {
                    "command": {
                        "type": "string",
                        "description": "The command to execute in the terminal"
                    }
                },
                "required": ["command"]
            }
        }
    },
    {
        "type": "function",
        "function": {
            "name": "open_browser_page",
            "description": "Open a new browser page at the specified URL",
            "parameters": {
                "type": "object",
                "properties": {
                    "url": {
                        "type": "string",
                        "description": "The URL to navigate to"
                    }
                },
                "required": ["url"]
            }
        }
    },
    {
        "type": "function",
        "function": {
            "name": "click_element",
            "description": "Click on an element in the browser page",
            "parameters": {
                "type": "object",
                "properties": {
                    "selector": {
                        "type": "string",
                        "description": "CSS selector of the element to click"
                    },
                    "text": {
                        "type": "string",
                        "description": "Text content of the element to click (alternative to selector)"
                    }
                },
                "required": []
            }
        }
    },
    {
        "type": "function",
        "function": {
            "name": "type_text",
            "description": "Type text into an input field in the browser",
            "parameters": {
                "type": "object",
                "properties": {
                    "selector": {
                        "type": "string",
                        "description": "CSS selector of the input element"
                    },
                    "text": {
                        "type": "string",
                        "description": "Text to type"
                    }
                },
                "required": ["selector", "text"]
            }
        }
    },
    {
        "type": "function",
        "function": {
            "name": "get_page_content",
            "description": "Get the current page content or specific element content",
            "parameters": {
                "type": "object",
                "properties": {
                    "selector": {
                        "type": "string",
                        "description": "CSS selector to get content from (optional, gets whole page if not provided)"
                    }
                },
                "required": []
            }
        }
    },
    {
        "type": "function",
        "function": {
            "name": "read_file",
            "description": "Read the contents of a file",
            "parameters": {
                "type": "object",
                "properties": {
                    "file_path": {
                        "type": "string",
                        "description": "Absolute path to the file to read"
                    },
                    "start_line": {
                        "type": "integer",
                        "description": "Starting line number (1-based)"
                    },
                    "end_line": {
                        "type": "integer",
                        "description": "Ending line number (1-based)"
                    }
                },
                "required": ["file_path", "start_line", "end_line"]
            }
        }
    },
    {
        "type": "function",
        "function": {
            "name": "write_file",
            "description": "Write or edit a file",
            "parameters": {
                "type": "object",
                "properties": {
                    "file_path": {
                        "type": "string",
                        "description": "Absolute path to the file"
                    },
                    "content": {
                        "type": "string",
                        "description": "Content to write to the file"
                    },
                    "mode": {
                        "type": "string",
                        "description": "Write mode: 'w' for overwrite, 'a' for append",
                        "enum": ["w", "a"]
                    }
                },
                "required": ["file_path", "content"]
            }
        }
    }
]

# Global browser instance
browser_context = None
playwright_instance = None

async def init_browser():
    global browser_context, playwright_instance
    if async_playwright is None:
        log.warning("Playwright o'rnatilmagan, browser tool o'chirilgan.")
        return
    if playwright_instance is None:
        playwright_instance = await async_playwright().start()
        browser = await playwright_instance.chromium.launch(headless=True)
        browser_context = await browser.new_context()

async def run_terminal_command(command: str) -> str:
    try:
        result = subprocess.run(command, shell=True, capture_output=True, text=True, timeout=30)
        output = result.stdout + result.stderr
        return output or "Command executed successfully"
    except subprocess.TimeoutExpired:
        return "Command timed out"
    except Exception as e:
        return f"Error: {str(e)}"

async def open_browser_page(url: str) -> str:
    await init_browser()
    page = await browser_context.new_page()
    await page.goto(url)
    return f"Opened page: {url}"

async def click_element(selector: str = None, text: str = None) -> str:
    if browser_context is None:
        return "Browser not initialized"
    pages = browser_context.pages
    if not pages:
        return "No pages open"
    page = pages[-1]  # Last page
    try:
        if selector:
            await page.click(selector)
        elif text:
            await page.click(f"text={text}")
        return "Clicked element"
    except Exception as e:
        return f"Error clicking: {str(e)}"

async def type_text(selector: str, text: str) -> str:
    if browser_context is None:
        return "Browser not initialized"
    pages = browser_context.pages
    if not pages:
        return "No pages open"
    page = pages[-1]
    try:
        await page.fill(selector, text)
        return "Text typed"
    except Exception as e:
        return f"Error typing: {str(e)}"

async def get_page_content(selector: str = None) -> str:
    if browser_context is None:
        return "Browser not initialized"
    pages = browser_context.pages
    if not pages:
        return "No pages open"
    page = pages[-1]
    try:
        if selector:
            content = await page.inner_text(selector)
        else:
            content = await page.content()
        return content[:2000]  # Limit length
    except Exception as e:
        return f"Error getting content: {str(e)}"

async def read_file(file_path: str, start_line: int, end_line: int) -> str:
    try:
        with open(file_path, 'r', encoding='utf-8') as f:
            lines = f.readlines()
        content = ''.join(lines[start_line-1:end_line])
        return content
    except Exception as e:
        return f"Error reading file: {str(e)}"

async def write_file(file_path: str, content: str, mode: str = 'w') -> str:
    try:
        with open(file_path, mode, encoding='utf-8') as f:
            f.write(content)
        return "File written successfully"
    except Exception as e:
        return f"Error writing file: {str(e)}"

async def execute_tool(tool_call):
    function_name = tool_call["function"]["name"]
    arguments = json.loads(tool_call["function"]["arguments"])
    
    if function_name == "run_terminal_command":
        return await run_terminal_command(arguments["command"])
    elif function_name == "open_browser_page":
        return await open_browser_page(arguments["url"])
    elif function_name == "click_element":
        return await click_element(arguments.get("selector"), arguments.get("text"))
    elif function_name == "type_text":
        return await type_text(arguments["selector"], arguments["text"])
    elif function_name == "get_page_content":
        return await get_page_content(arguments.get("selector"))
    elif function_name == "read_file":
        return await read_file(arguments["file_path"], arguments["start_line"], arguments["end_line"])
    elif function_name == "write_file":
        return await write_file(arguments["file_path"], arguments["content"], arguments.get("mode", "w"))
    else:
        return "Unknown tool"

# ================================================================
#                       TARIFLAR
# ================================================================

PLANS = {
    "free": {
        "uz": f"{ce('free', '🆓')} Bepul",
        "ru": f"{ce('free', '🆓')} Бесплатно",
        "en": f"{ce('free', '🆓')} Free",
        "price":          0,
        "message_limit":  30,
        "message_period": "day",
        "image_limit":    5,
        "image_period":   "day",
        "video_limit":    1,
        "video_period":   "3days",
        "deploy_limit":   1,
        "deploy_period":  "day",
        "video_model":    "veo-3.1-lite-t2v",
        "image_gen":      True,
        "file_analysis":  True,
        "free_models":    True,
    },
    "professional": {
        "uz": f"{ce('vip', '🤴')} VIP",
        "ru": f"{ce('vip', '🤴')} VIP",
        "en": f"{ce('vip', '🤴')} VIP",
        "price":          39_990,
        "message_limit":  1500,
        "message_period": "month",
        "image_limit":    100,
        "image_period":   "month",
        "video_limit":    15,
        "video_period":   "month",
        "deploy_limit":   15,
        "deploy_period":  "month",
        "video_model":    "kling-v3-t2v",
        "image_gen":      True,
        "file_analysis":  True,
        "free_models":    True,
    },
    "team": {
        "uz": f"{ce('team', '👥')} Team",
        "ru": f"{ce('team', '👥')} Team",
        "en": f"{ce('team', '👥')} Team",
        "price":          79_990,
        "message_limit":  15000,
        "message_period": "month",
        "image_limit":    300,
        "image_period":   "month",
        "video_limit":    50,
        "video_period":   "month",
        "deploy_limit":   55,
        "deploy_period":  "month",
        "video_model":    "kling-v3-t2v",
        "image_gen":      True,
        "file_analysis":  True,
        "free_models":    True,
    }
}

MAX_HISTORY      = 20
MAX_TOKENS       = 2048
TEMPERATURE      = 0.7
FREE_IMAGE_LIMIT = 5

# ================================================================
#                       SYSTEM PROMPT
# ================================================================

SYSTEM_PROMPT = {
    "uz": (
        "Sen DEVELOPER AI — professional va do'stona sun'iy intellekt yordamchisan. "
        "Foydalanuvchi bilan O'zbek, Rus yoki Ingliz tilida muloqot qilasan. "
        "Qaysi tilda yozsalar, o'sha tilda javob berasan. "
        "Aniq, foydali, batafsil javoblar berasan. "
        "Dasturlash, matematika, ijod, tahlil — barcha sohalarda yordam berasan. "
        "Javoblarni chiroyli formatlaysan (HTML: <b>, <i>, <code>, <pre>). "
        "Hech qachon o'zingning texnik tafsilotlarini (API, model nomi) aytma. "
        "Senda brauzerni boshqarish, terminal buyruqlarini bajarish, fayllarni o'qish/yozish va avtomatlashtirish uchun vositalar mavjud. Kerak bo'lganda foydalanuvchi kompyuterida harakatlarni bajarish uchun ulardan foydalan."
    ),
    "ru": (
        "Ты DEVELOPER AI — профессиональный и дружелюбный ИИ-ассистент. "
        "Общайся на том языке, на котором пишет пользователь. "
        "Давай точные, полезные, подробные ответы. "
        "Форматируй красиво (HTML: <b>, <i>, <code>, <pre>). "
        "Никогда не раскрывай технические детали. "
        "У тебя есть инструменты для управления браузером, выполнения команд терминала, чтения/записи файлов и автоматизации. Используй их при необходимости для выполнения действий на компьютере пользователя."
    ),
    "en": (
        "You are DEVELOPER AI — a professional and friendly AI assistant. "
        "Respond in whatever language the user writes. "
        "Give accurate, helpful, detailed answers. "
        "Format beautifully (HTML: <b>, <i>, <code>, <pre>). "
        "Never reveal technical details. "
        "You have access to tools to control browser, run terminal commands, read/write files, and automate tasks. Use them when needed to perform actions on the user's computer."
    ),
}

CODE_SYSTEM = {
    "uz": (
        "Sen CODE AI — professional dasturchi yordamchisan. "
        "Foydalanuvchi bilan O'zbek, Rus yoki Ingliz tilida gaplash. "
        "Qaysi tilda yozsalar, o'sha tilda javob ber. "
        "Faqat sifatli, ishlaydigan kod yoz. "
        "Kodni doim <pre><code>...\n</code></pre> blokida formatlaysan. "
        "Kodga foydali izohlar qo'shasan. "
        "Xatoni tushuntirib, to'g'ri yechim berasan. "
        "Zamonaviy yechimlar va best practices tavsiya qilasan."
    ),
    "ru": (
        "Ты CODE AI — профессиональный помощник по программированию. "
        "Общайся на языке пользователя. "
        "Пиши только рабочий, качественный код. "
        "Всегда форматируй код в блоках <pre><code>...\n</code></pre>. "
        "Добавляй полезные комментарии. "
        "Объясняй ошибки и предлагай правильное решение."
    ),
    "en": (
        "You are CODE AI — a professional coding assistant. "
        "Respond in the user's language. "
        "Write only clean, working code. "
        "Always format code inside <pre><code>...\n</code></pre> blocks. "
        "Add helpful comments. Explain bugs and provide correct solutions."
    ),
}

LANG_NAMES = {"uz": "🇺🇿 O'zbek", "ru": "🇷🇺 Русский", "en": "🇬🇧 English"}

# ================================================================
#                       UI TEKSTLAR
# ================================================================

T = {
    "welcome": {
        "uz": (
            f"{ce('hello', '👋')} <b>Salom, {{name}}!</b>\n\n"
            f"{ce('bot', '🤖')} <b>DEVELOPER AI</b> ga xush kelibsiz!\n\n"
            "<blockquote>"
            f"{ce('message', '✉️')} Istalgan savolingizni yozing\n"
            f"{ce('lang', '🌐')} 3 tilda: O'zbek · Rus · Ingliz\n"
            f"{ce('history', '🤩')} Suhbat tarixini eslab qoladi\n"
            f"{ce('file', '📁')} Fayllarni tahlil qiladi\n"
            f"{ce('image', '📷')} Rasm yaratadi (bepul!)\n"
            f"{ce('server', '🚀')} Loyihangizni serverga deploy qiladi\n"
            "💻 Dasturlashda yordam beradi"
            "</blockquote>\n\n"
            f"{ce('vip', '🤴')} <b>Tarif:</b> {{plan}} | "
            f"{ce('stats', '▪️')} <b>Bugun:</b> {{used}}/{{limit}}\n\n"
            f"{ce('message', '✉️')} <b>Savolingizni yozing!</b>"
        ),
        "ru": (
            f"{ce('hello', '👋')} <b>Привет, {{name}}!</b>\n\n"
            f"{ce('bot', '🤖')} Добро пожаловать в <b>DEVELOPER AI</b>!\n\n"
            "<blockquote>"
            f"{ce('message', '✉️')} Задайте любой вопрос\n"
            f"{ce('lang', '🌐')} 3 языка: Узбекский · Русский · Английский\n"
            f"{ce('history', '🤩')} Запоминает историю чата\n"
            f"{ce('file', '📁')} Анализирует файлы\n"
            f"{ce('image', '📷')} Создаёт изображения (бесплатно!)\n"
            f"{ce('server', '🚀')} Деплоит проекты на сервер\n"
            "💻 Помогает с программированием"
            "</blockquote>\n\n"
            f"{ce('vip', '🤴')} <b>Тариф:</b> {{plan}} | "
            f"{ce('stats', '▪️')} <b>Сегодня:</b> {{used}}/{{limit}}\n\n"
            f"{ce('message', '✉️')} <b>Напишите вопрос!</b>"
        ),
        "en": (
            f"{ce('hello', '👋')} <b>Hello, {{name}}!</b>\n\n"
            f"{ce('bot', '🤖')} Welcome to <b>DEVELOPER AI</b>!\n\n"
            "<blockquote>"
            f"{ce('message', '✉️')} Ask anything you want\n"
            f"{ce('lang', '🌐')} 3 languages: Uzbek · Russian · English\n"
            f"{ce('history', '🤩')} Remembers chat history\n"
            f"{ce('file', '📁')} Analyzes files\n"
            f"{ce('image', '📷')} Generates images (free!)\n"
            f"{ce('server', '🚀')} Deploys your projects to server\n"
            "💻 Helps with programming"
            "</blockquote>\n\n"
            f"{ce('vip', '🤴')} <b>Plan:</b> {{plan}} | "
            f"{ce('stats', '▪️')} <b>Today:</b> {{used}}/{{limit}}\n\n"
            f"{ce('message', '✉️')} <b>Type your question!</b>"
        ),
    },
    "limit_reached": {
        "uz": (
            "⚠️ <b>Bugungi limitingiz tugadi!</b>\n\n"
            "Bugun {limit} ta so'rov yubordingiz.\n\n"
            "📋 <b>Professional</b> tarif orqali limitingizni kengaytiring!"
        ),
        "ru": (
            "⚠️ <b>Дневной лимит исчерпан!</b>\n\n"
            "Сегодня вы отправили {limit} запросов.\n\n"
            "📋 Расширьте лимит через тариф <b>Professional</b>!"
        ),
        "en": (
            "⚠️ <b>Daily limit reached!</b>\n\n"
            "You've sent {limit} requests today.\n\n"
            "📋 Upgrade to <b>Professional</b> for more!"
        ),
    },
    "server_error": {
        "uz": "⚠️ <b>Server bilan muammo yuz berdi.</b>\nBiroz kutib qayta urinib ko'ring.",
        "ru": "⚠️ <b>Возникла проблема с сервером.</b>\nПодождите и попробуйте снова.",
        "en": "⚠️ <b>Server issue occurred.</b>\nPlease try again in a moment.",
    },
    "image_limit_reached": {
        "uz": "⚠️ <b>Free tarifda rasm generatsiya uchun kuniga {limit} ta limit bor.</b>\nIltimos, /plans orqali premiumga o'ting.",
        "ru": "⚠️ <b>Для бесплатного тарифа ограничение {limit} в день.</b>\nПожалуйста, перейдите на /plans.",
        "en": "⚠️ <b>Free plan allows {limit} image generations per day.</b>\nPlease upgrade via /plans.",
    },
    "video_limit_reached": {
        "uz": "⚠️ <b>Video limiti tugadi.</b>\nFree tarifda 3 kunda {limit} ta video yaratish mumkin.\nIltimos, /plans orqali premiumga o'ting.",
        "ru": "⚠️ <b>Лимит видео исчерпан.</b>\nДля бесплатного тарифа доступно {limit} видео за 3 дня.\nПожалуйста, перейдите на /plans.",
        "en": "⚠️ <b>Video limit reached.</b>\nFree plan allows {limit} video every 3 days.\nPlease upgrade via /plans.",
    },
    "deploy_limit_reached": {
        "uz": "⚠️ <b>Deploy limiti tugadi.</b>\nFree tarifda kuniga {limit} ta deploy mavjud.\nIltimos, /plans orqali premiumga o'ting.",
        "ru": "⚠️ <b>Лимит деплоя исчерпан.</b>\nДля бесплатного тарифа {limit} деплой в день.\nПожалуйста, перейдите на /plans.",
        "en": "⚠️ <b>Deploy limit reached.</b>\nFree plan allows {limit} deploy per day.\nPlease upgrade via /plans.",
    },
    "ai11_soon": {
        "uz": "🚀 <b>AI 1.1 modeli yaratilmoqda...</b>\n\nTez orada taqdim etiladi! 🎉",
        "ru": "🚀 <b>Модель AI 1.1 в процессе создания...</b>\n\nСкоро будет представлена! 🎉",
        "en": "🚀 <b>AI 1.1 model is being created...</b>\n\nComing soon! 🎉",
    },
    "clear_done": {
        "uz": f"{ce('trash', '🗑')} <b>Suhbat tarixi tozalandi!</b>",
        "ru": f"{ce('trash', '🗑')} <b>История чата очищена!</b>",
        "en": f"{ce('trash', '🗑')} <b>Chat history cleared!</b>",
    },
    "image_gen": {
        "uz": f"{ce('loading', '♾️')} Rasm yaratilmoqda...",
        "ru": f"{ce('loading', '♾️')} Создаётся изображение...",
        "en": f"{ce('loading', '♾️')} Generating image...",
    },
    "select_lang": {
        "uz": f"{ce('lang', '🌐')} <b>Til tanlang:</b>",
        "ru": f"{ce('lang', '🌐')} <b>Выберите язык:</b>",
        "en": f"{ce('lang', '🌐')} <b>Select language:</b>",
    },
}

# ================================================================
#                       LOGGING & BOT
# ================================================================

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s | %(levelname)s | %(message)s",
    datefmt="%Y-%m-%d %H:%M:%S",
)
log = logging.getLogger("DevAI")

bot     = Bot(token=BOT_TOKEN, default=DefaultBotProperties(parse_mode="HTML"))
storage = MemoryStorage()
dp      = Dispatcher(storage=storage)

# ================================================================
#                       DATABASE
# ================================================================

async def init_db():
    async with aiosqlite.connect(DB_PATH) as db:
        await db.executescript("""
            CREATE TABLE IF NOT EXISTS users (
                tg_id        INTEGER PRIMARY KEY,
                username     TEXT,
                full_name    TEXT,
                lang         TEXT DEFAULT 'uz',
                plan         TEXT DEFAULT 'free',
                plan_until   TEXT,
                model_key    TEXT DEFAULT 'llama3_70b',
                joined_at    TEXT DEFAULT (datetime('now')),
                is_banned    INTEGER DEFAULT 0,
                img_settings TEXT DEFAULT '',
                vid_settings TEXT DEFAULT ''
            );
            CREATE TABLE IF NOT EXISTS usage (
                id          INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id     INTEGER NOT NULL,
                date        TEXT NOT NULL,
                count       INTEGER DEFAULT 0,
                UNIQUE(user_id, date)
            );
            CREATE TABLE IF NOT EXISTS image_usage (
                id          INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id     INTEGER NOT NULL,
                date        TEXT NOT NULL,
                count       INTEGER DEFAULT 0,
                UNIQUE(user_id, date)
            );
            CREATE TABLE IF NOT EXISTS video_usage (
                id          INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id     INTEGER NOT NULL,
                date        TEXT NOT NULL,
                count       INTEGER DEFAULT 0,
                UNIQUE(user_id, date)
            );
            CREATE TABLE IF NOT EXISTS deploy_usage (
                id          INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id     INTEGER NOT NULL,
                date        TEXT NOT NULL,
                count       INTEGER DEFAULT 0,
                UNIQUE(user_id, date)
            );
            CREATE TABLE IF NOT EXISTS payments (
                id          INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id     INTEGER NOT NULL,
                plan        TEXT NOT NULL,
                amount      INTEGER NOT NULL,
                checkout_id TEXT,
                status      TEXT DEFAULT 'pending',
                created_at  TEXT DEFAULT (datetime('now')),
                paid_at     TEXT
            );
            CREATE TABLE IF NOT EXISTS conversations (
                user_id     INTEGER PRIMARY KEY,
                history     TEXT DEFAULT '[]',
                updated_at  TEXT DEFAULT (datetime('now'))
            );
        """)
        await db.commit()
        # Mavjud DB lar uchun migratsiya
        for col in ("img_settings", "vid_settings"):
            try:
                await db.execute(f"ALTER TABLE users ADD COLUMN {col} TEXT DEFAULT ''")
                await db.commit()
            except Exception:
                pass
    log.info("DB ready ✓")


async def db_upsert_user(tg_id: int, username: str, full_name: str):
    async with aiosqlite.connect(DB_PATH) as db:
        async with db.execute("SELECT tg_id FROM users WHERE tg_id=?", (tg_id,)) as c:
            exists = await c.fetchone()
        if not exists:
            await db.execute(
                "INSERT INTO users(tg_id,username,full_name) VALUES(?,?,?)",
                (tg_id, username, full_name)
            )
        else:
            await db.execute(
                "UPDATE users SET username=?,full_name=? WHERE tg_id=?",
                (username, full_name, tg_id)
            )
        await db.commit()


async def db_get_user(tg_id: int) -> Optional[aiosqlite.Row]:
    async with aiosqlite.connect(DB_PATH) as db:
        db.row_factory = aiosqlite.Row
        async with db.execute("SELECT * FROM users WHERE tg_id=?", (tg_id,)) as c:
            return await c.fetchone()


async def db_set(tg_id: int, field: str, value):
    async with aiosqlite.connect(DB_PATH) as db:
        await db.execute(f"UPDATE users SET {field}=? WHERE tg_id=?", (value, tg_id))
        await db.commit()




# ── ModelsLab foydalanuvchi sozlamalari ──────────────────────────
def _settings_field(kind: str) -> str:
    return "img_settings" if kind == "img" else "vid_settings"

def _settings_defaults(kind: str) -> dict:
    return dict(DEFAULT_IMG_SETTINGS if kind == "img" else DEFAULT_VID_SETTINGS)

async def db_get_settings(tg_id: int, kind: str) -> dict:
    """kind: 'img' yoki 'vid'."""
    user = await db_get_user(tg_id)
    defaults = _settings_defaults(kind)
    if not user:
        return defaults
    try:
        raw = user[_settings_field(kind)]
    except (IndexError, KeyError):
        raw = ""
    if raw:
        try:
            data = json.loads(raw)
            if isinstance(data, dict):
                merged = defaults
                merged.update(data)
                return merged
        except Exception:
            pass
    return defaults

async def db_save_settings(tg_id: int, kind: str, data: dict):
    await db_set(tg_id, _settings_field(kind), json.dumps(data, ensure_ascii=False))

async def db_update_setting(tg_id: int, kind: str, key: str, value):
    cur = await db_get_settings(tg_id, kind)
    cur[key] = value
    await db_save_settings(tg_id, kind, cur)
    return cur


async def db_get_usage(tg_id: int) -> int:
    today = datetime.now().strftime("%Y-%m-%d")
    async with aiosqlite.connect(DB_PATH) as db:
        async with db.execute(
            "SELECT count FROM usage WHERE user_id=? AND date=?", (tg_id, today)
        ) as c:
            row = await c.fetchone()
            return row[0] if row else 0


async def db_get_message_usage(tg_id: int, plan: str = "free") -> int:
    today = datetime.now().date()
    period = PLANS.get(plan, PLANS["free"]).get("message_period", "day")
    async with aiosqlite.connect(DB_PATH) as db:
        if period == "day":
            date_key = today.strftime("%Y-%m-%d")
            async with db.execute(
                "SELECT count FROM usage WHERE user_id=? AND date=?", (tg_id, date_key)
            ) as c:
                row = await c.fetchone()
                return row[0] if row else 0
        if period == "month":
            start = today.replace(day=1).strftime("%Y-%m-%d")
            async with db.execute(
                "SELECT COALESCE(SUM(count),0) FROM usage WHERE user_id=? AND date>=?",
                (tg_id, start)
            ) as c:
                row = await c.fetchone()
                return row[0] if row else 0
        # fallback to daily
        return await db_get_usage(tg_id)


async def db_inc_usage(tg_id: int):
    today = datetime.now().strftime("%Y-%m-%d")
    async with aiosqlite.connect(DB_PATH) as db:
        await db.execute(
            "INSERT INTO usage(user_id,date,count) VALUES(?,?,1) "
            "ON CONFLICT(user_id,date) DO UPDATE SET count=count+1",
            (tg_id, today)
        )
        await db.commit()


async def db_get_image_usage(tg_id: int, plan: str = "free") -> int:
    today = datetime.now().date()
    async with aiosqlite.connect(DB_PATH) as db:
        if plan == "free":
            date_key = today.strftime("%Y-%m-%d")
            async with db.execute(
                "SELECT count FROM image_usage WHERE user_id=? AND date=?", (tg_id, date_key)
            ) as c:
                row = await c.fetchone()
                return row[0] if row else 0
        start = today.replace(day=1).strftime("%Y-%m-%d")
        async with db.execute(
            "SELECT COALESCE(SUM(count),0) FROM image_usage WHERE user_id=? AND date>=?",
            (tg_id, start)
        ) as c:
            row = await c.fetchone()
            return row[0] if row else 0


async def db_inc_image_usage(tg_id: int):
    today = datetime.now().strftime("%Y-%m-%d")
    async with aiosqlite.connect(DB_PATH) as db:
        await db.execute(
            "INSERT INTO image_usage(user_id,date,count) VALUES(?,?,1) "
            "ON CONFLICT(user_id,date) DO UPDATE SET count=count+1",
            (tg_id, today)
        )
        await db.commit()


async def db_get_video_usage(tg_id: int, plan: str = "free") -> int:
    today = datetime.now().date()
    async with aiosqlite.connect(DB_PATH) as db:
        if plan == "free":
            start = (today - timedelta(days=2)).strftime("%Y-%m-%d")
            async with db.execute(
                "SELECT COALESCE(SUM(count),0) FROM video_usage WHERE user_id=? AND date>=?",
                (tg_id, start)
            ) as c:
                row = await c.fetchone()
                return row[0] if row else 0
        start = today.replace(day=1).strftime("%Y-%m-%d")
        async with db.execute(
            "SELECT COALESCE(SUM(count),0) FROM video_usage WHERE user_id=? AND date>=?",
            (tg_id, start)
        ) as c:
            row = await c.fetchone()
            return row[0] if row else 0


async def db_inc_video_usage(tg_id: int):
    today = datetime.now().strftime("%Y-%m-%d")
    async with aiosqlite.connect(DB_PATH) as db:
        await db.execute(
            "INSERT INTO video_usage(user_id,date,count) VALUES(?,?,1) "
            "ON CONFLICT(user_id,date) DO UPDATE SET count=count+1",
            (tg_id, today)
        )
        await db.commit()


async def db_get_deploy_usage(tg_id: int, plan: str = "free") -> int:
    today = datetime.now().date()
    async with aiosqlite.connect(DB_PATH) as db:
        if plan == "free":
            date_key = today.strftime("%Y-%m-%d")
            async with db.execute(
                "SELECT count FROM deploy_usage WHERE user_id=? AND date=?", (tg_id, date_key)
            ) as c:
                row = await c.fetchone()
                return row[0] if row else 0
        start = today.replace(day=1).strftime("%Y-%m-%d")
        async with db.execute(
            "SELECT COALESCE(SUM(count),0) FROM deploy_usage WHERE user_id=? AND date>=?",
            (tg_id, start)
        ) as c:
            row = await c.fetchone()
            return row[0] if row else 0


async def db_inc_deploy_usage(tg_id: int):
    today = datetime.now().strftime("%Y-%m-%d")
    async with aiosqlite.connect(DB_PATH) as db:
        await db.execute(
            "INSERT INTO deploy_usage(user_id,date,count) VALUES(?,?,1) "
            "ON CONFLICT(user_id,date) DO UPDATE SET count=count+1",
            (tg_id, today)
        )
        await db.commit()


async def db_get_history(tg_id: int) -> List[dict]:
    async with aiosqlite.connect(DB_PATH) as db:
        async with db.execute(
            "SELECT history FROM conversations WHERE user_id=?", (tg_id,)
        ) as c:
            row = await c.fetchone()
            if row:
                try:
                    return json.loads(row[0])
                except Exception:
                    return []
    return []


async def db_save_history(tg_id: int, history: List[dict]):
    if len(history) > MAX_HISTORY * 2:
        history = history[-MAX_HISTORY * 2:]
    now    = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    h_json = json.dumps(history, ensure_ascii=False)
    async with aiosqlite.connect(DB_PATH) as db:
        await db.execute(
            "INSERT INTO conversations(user_id,history,updated_at) VALUES(?,?,?) "
            "ON CONFLICT(user_id) DO UPDATE SET history=?,updated_at=?",
            (tg_id, h_json, now, h_json, now)
        )
        await db.commit()


async def db_clear_history(tg_id: int):
    await db_save_history(tg_id, [])


async def db_all_ids() -> List[int]:
    async with aiosqlite.connect(DB_PATH) as db:
        async with db.execute("SELECT tg_id FROM users WHERE is_banned=0") as c:
            return [r[0] for r in await c.fetchall()]


async def db_admin_stats() -> dict:
    async with aiosqlite.connect(DB_PATH) as db:
        s     = {}
        today = datetime.now().strftime("%Y-%m-%d")
        for k, sql in [
            ("total", "SELECT COUNT(*) FROM users"),
            ("vip",   "SELECT COUNT(*) FROM users WHERE plan='professional'"),
            ("team",  "SELECT COUNT(*) FROM users WHERE plan='team'"),
            ("msgs",  "SELECT COALESCE(SUM(count),0) FROM usage"),
            ("today", f"SELECT COALESCE(SUM(count),0) FROM usage WHERE date='{today}'"),
            ("rev",   "SELECT COALESCE(SUM(amount),0) FROM payments WHERE status='paid'"),
        ]:
            async with db.execute(sql) as c:
                s[k] = (await c.fetchone())[0]
    return s


async def db_save_payment(user_id: int, plan: str, amount: int, checkout_id: str) -> int:
    async with aiosqlite.connect(DB_PATH) as db:
        cur = await db.execute(
            "INSERT INTO payments(user_id,plan,amount,checkout_id) VALUES(?,?,?,?)",
            (user_id, plan, amount, checkout_id)
        )
        await db.commit()
        return cur.lastrowid


async def db_confirm_payment(checkout_id: str) -> Optional[aiosqlite.Row]:
    async with aiosqlite.connect(DB_PATH) as db:
        db.row_factory = aiosqlite.Row
        async with db.execute(
            "SELECT * FROM payments WHERE checkout_id=? AND status='pending'",
            (checkout_id,)
        ) as c:
            pay = await c.fetchone()
        if not pay:
            return None
        now   = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
        until = (datetime.now() + timedelta(days=30)).strftime("%Y-%m-%d")
        await db.execute(
            "UPDATE payments SET status='paid',paid_at=? WHERE checkout_id=?",
            (now, checkout_id)
        )
        await db.execute(
            "UPDATE users SET plan=?,plan_until=? WHERE tg_id=?",
            (pay["plan"], until, pay["user_id"])
        )
        await db.commit()
        return pay

# ================================================================
#                       HELPERS
# ================================================================

def get_lang(user: Optional[aiosqlite.Row]) -> str:
    if user and user["lang"]:
        return user["lang"]
    return "uz"


def get_plan(user: Optional[aiosqlite.Row]) -> str:
    if not user:
        return "free"
    plan  = user["plan"] or "free"
    until = user["plan_until"]
    if plan != "free" and until:
        try:
            if datetime.strptime(until, "%Y-%m-%d") < datetime.now():
                return "free"
        except Exception:
            pass
    return plan


def get_plan_quota(plan: str, key: str) -> int:
    return PLANS.get(plan, PLANS["free"]).get(key, 0)


def get_message_limit(plan: str) -> int:
    return get_plan_quota(plan, "message_limit")


def get_image_limit(plan: str) -> int:
    return get_plan_quota(plan, "image_limit")


def get_video_limit(plan: str) -> int:
    return get_plan_quota(plan, "video_limit")


def get_deploy_limit(plan: str) -> int:
    return get_plan_quota(plan, "deploy_limit")


def get_limit(plan: str) -> int:
    return get_message_limit(plan)


def t(key: str, lang: str, **kw) -> str:
    text = T.get(key, {}).get(lang) or T.get(key, {}).get("uz", "")
    if kw:
        try:
            text = text.format(**kw)
        except Exception:
            pass
    return text


def is_admin(uid: int) -> bool:
    return uid in ADMIN_IDS


async def send_sticker_if_available(chat_id: int, sticker_key: str):
    sticker_id = STICKER_IDS.get(sticker_key)
    if not sticker_id:
        return
    try:
        await bot.send_sticker(chat_id, sticker=sticker_id)
    except Exception:
        pass


async def answer_msg(msg: Message, text: str, reply_markup=None, sticker_key: Optional[str] = None):
    if sticker_key:
        await send_sticker_if_available(msg.chat.id, sticker_key)
    await msg.answer(text, parse_mode="HTML", reply_markup=reply_markup)


async def safe_edit(msg, text, kb=None):
    """
    Xabarni edit qilishga urinadi.
    Agar xabar edit bo'lmasa (masalan, rasm bo'lsa) — eski xabarni o'chirib, yangi yuboradi.
    """
    try:
        await msg.edit_text(text, parse_mode="HTML", reply_markup=kb)
    except Exception:
        # Edit bo'lmasa — eski xabarni o'chirib yangi yuboramiz
        try:
            await msg.delete()
        except Exception:
            pass
        try:
            await msg.answer(text, parse_mode="HTML", reply_markup=kb)
        except Exception:
            pass


async def delete_and_send(call: CallbackQuery, text: str, kb=None):
    """
    Callback xabarini o'chirib yangi xabar yuboradi.
    Bu orqali eski bo'lim xabarlari to'planib qolmaydi.
    """
    try:
        await call.message.delete()
    except Exception:
        pass
    try:
        await call.message.answer(text, parse_mode="HTML", reply_markup=kb)
    except Exception:
        pass


async def ensure_user(msg: Message) -> Optional[aiosqlite.Row]:
    await db_upsert_user(
        msg.from_user.id,
        msg.from_user.username or "",
        msg.from_user.full_name or ""
    )
    return await db_get_user(msg.from_user.id)

# ================================================================
#                       DEPLOY WEBAPP HELPERS
# ================================================================

def get_deploy_url(user_id: int, first_name: str, username: str = "") -> str:
    params = f"?user={user_id}&name={first_name}"
    if username:
        params += f"&username={username}"
    return f"{DASHBOARD_URL}/{params}"


def get_bot_deploy_url(user_id: int, first_name: str, username: str = "") -> str:
    params = f"?user={user_id}&name={first_name}"
    if username:
        params += f"&username={username}"
    return f"{DASHBOARD_URL}/deploy/bot{params}"


def get_web_deploy_url(user_id: int, first_name: str, username: str = "") -> str:
    params = f"?user={user_id}&name={first_name}"
    if username:
        params += f"&username={username}"
    return f"{DASHBOARD_URL}/deploy/web{params}"


def get_system_deploy_url(user_id: int, first_name: str, username: str = "") -> str:
    params = f"?user={user_id}&name={first_name}"
    if username:
        params += f"&username={username}"
    return f"{DASHBOARD_URL}/deploy/system{params}"

# ================================================================
#                       GROQ API
# ================================================================

async def groq_chat(messages: List[dict], model_key: str = DEFAULT_MODEL, tools: List[dict] = None) -> Optional[str]:
    model_info      = GROQ_MODELS.get(model_key, GROQ_MODELS[DEFAULT_MODEL])
    model_id        = model_info["id"]
    supports_system = model_info.get("supports_system", True)

    if not supports_system:
        fixed_messages = []
        system_content = ""
        for m in messages:
            if m["role"] == "system":
                system_content = m["content"]
            else:
                fixed_messages.append(m)
        if system_content and fixed_messages:
            for i, m in enumerate(fixed_messages):
                if m["role"] == "user":
                    fixed_messages[i] = {
                        "role":    "user",
                        "content": f"[Yo'riqnoma: {system_content}]\n\n{m['content']}"
                    }
                    break
        messages = fixed_messages

    headers = {
        "Authorization": f"Bearer {GROQ_API_KEY}",
        "Content-Type":  "application/json",
    }
    payload = {
        "model":       model_id,
        "messages":    messages,
        "max_tokens":  MAX_TOKENS,
        "temperature": TEMPERATURE,
        "stream":      False,
    }
    if tools:
        payload["tools"] = tools

    try:
        async with aiohttp.ClientSession() as s:
            async with s.post(
                f"{GROQ_BASE}/chat/completions",
                json=payload, headers=headers,
                timeout=aiohttp.ClientTimeout(total=60),
            ) as r:
                if r.status == 429:
                    log.warning(f"Groq rate limit: {model_id}")
                    return "__LIMIT__"
                if r.status != 200:
                    err_text = await r.text()
                    log.error(f"Groq {r.status} [{model_id}]: {err_text[:200]}")
                    if model_key != DEFAULT_MODEL:
                        log.info(f"Fallback to {DEFAULT_MODEL}")
                        return await groq_chat(messages, DEFAULT_MODEL, tools)
                    return None
                data = await r.json()
                message = data["choices"][0]["message"]
                if "tool_calls" in message:
                    tool_calls = message["tool_calls"]
                    messages.append(message)  # Add the assistant message with tool calls
                    for tool_call in tool_calls:
                        result = await execute_tool(tool_call)
                        messages.append({
                            "role": "tool",
                            "tool_call_id": tool_call["id"],
                            "content": result
                        })
                    # Recursively call with tool results
                    return await groq_chat(messages, model_key, tools)
                else:
                    content = message.get("content", "")
                    return content
    except asyncio.TimeoutError:
        log.error(f"Groq timeout: {model_id}")
        return None
    except Exception as e:
        log.error(f"Groq error [{model_id}]: {e}")
        return None


async def groq_list_models() -> List[str]:
    headers = {"Authorization": f"Bearer {GROQ_API_KEY}"}
    try:
        async with aiohttp.ClientSession() as s:
            async with s.get(
                f"{GROQ_BASE}/models", headers=headers,
                timeout=aiohttp.ClientTimeout(total=10),
            ) as r:
                data = await r.json()
                return [m["id"] for m in data.get("data", [])]
    except Exception:
        return []

# ================================================================
#   RASM YARATISH — ModelsLab (Qwen-Image 2.0 Pro)
#   Hujjat: modelslab.com/models/alibaba_cloud/qwen-image-2.0-pro-text-to-image/api
# ================================================================

async def enhance_image_prompt(prompt: str, lang: str) -> str:
    """Promptni inglizchaga tarjima qilib yaxshilaydi (Groq orqali)."""
    system = (
        "You are an expert at creating image generation prompts. "
        "Translate the user's description to English if needed, "
        "then enhance it to be detailed, vivid, and suitable for image generation. "
        "Return ONLY the enhanced English prompt, nothing else. Max 80 words."
    )
    messages = [
        {"role": "system", "content": system},
        {"role": "user",   "content": f"Create image prompt for: {prompt}"},
    ]
    result = await groq_chat(messages, "llama3_8b")
    if result and result not in ("__LIMIT__", None):
        return result.strip()
    return prompt


async def _modelslab_fetch_result(session: aiohttp.ClientSession, fetch_url: str) -> Optional[dict]:
    """ModelsLab uzoq job uchun natijani polling qilish."""
    payload = {"key": MODELSLAB_API_KEY}
    headers = {"Content-Type": "application/json"}
    for _ in range(40):  # ~3 daqiqa
        await asyncio.sleep(5)
        try:
            async with session.post(fetch_url, json=payload, headers=headers,
                                    timeout=aiohttp.ClientTimeout(total=30)) as r:
                data = await r.json()
                status = data.get("status")
                if status == "success":
                    return data
                if status in ("failed", "error"):
                    log.error(f"ModelsLab job failed: {str(data)[:300]}")
                    return None
        except Exception as e:
            log.error(f"ModelsLab polling error: {e}")
    return None


async def modelslab_generate_image(prompt: str, settings: dict) -> Optional[bytes]:
    """ModelsLab v7 text-to-image — foydalanuvchi sozlamalari bilan."""
    if not MODELSLAB_API_KEY:
        return None
    payload = {
        "key":                 MODELSLAB_API_KEY,
        "model_id":            settings.get("model_id", DEFAULT_IMG_SETTINGS["model_id"]),
        "prompt":              prompt,
        "negative_prompt":     settings.get("negative_prompt", ""),
        "width":               str(settings.get("width", 1024)),
        "height":              str(settings.get("height", 1024)),
        "samples":             str(settings.get("samples", 1)),
        "num_inference_steps": str(settings.get("num_inference_steps", 30)),
        "guidance_scale":      settings.get("guidance_scale", 7.5),
        "safety_checker":      "yes" if settings.get("safety_checker", True) else "no",
        "enhance_prompt":      "yes" if settings.get("enhance_prompt", True) else "no",
        "seed":                settings.get("seed"),
        "scheduler":           settings.get("scheduler", "UniPCMultistepScheduler"),
        "base64":              "no",
    }
    headers = {"Content-Type": "application/json"}
    try:
        async with aiohttp.ClientSession() as s:
            async with s.post(MODELSLAB_IMG_URL, json=payload, headers=headers,
                            timeout=aiohttp.ClientTimeout(total=180)) as r:
                data = await r.json()
                status = data.get("status")
                output = data.get("output") or []
                if status == "processing":
                    fetch_url = data.get("fetch_result")
                    if fetch_url:
                        done = await _modelslab_fetch_result(s, fetch_url)
                        if done:
                            output = done.get("output") or []
                            status = "success"
                if status == "success" and output:
                    img_url = output[0]
                    async with s.get(img_url, timeout=aiohttp.ClientTimeout(total=60)) as ir:
                        if ir.status == 200:
                            return await ir.read()
                log.error(f"ModelsLab image error {r.status}: {str(data)[:400]}")
    except Exception as e:
        log.error(f"ModelsLab image exception: {e}")
    return None


# ────────────────────────────────────────────────────────────────
#   G4F — Gemini "Nano Banana" (gemini-2.5-flash-image)  BEPUL, API-keysiz
#   pip install -U g4f
# ────────────────────────────────────────────────────────────────
async def g4f_nano_banana_generate(prompt: str) -> Optional[bytes]:
    """
    g4f orqali Google Gemini 'nano banana' (gemini-2.5-flash-image) modelidan
    rasm yaratadi. API key talab qilmaydi — bepul provayderlar zanjiri ishlatiladi.
    """
    try:
        from g4f.client import AsyncClient  # lazy import
    except ImportError:
        log.warning("g4f kutubxonasi o'rnatilmagan: `pip install -U g4f`")
        return None

    # Bir nechta model nomlarini sinab ko'ramiz (g4f versiyasiga qarab nom farq qiladi)
    candidate_models = [
        "gemini-2.5-flash-image",
        "gemini-2.5-flash-image-preview",
        "gemini-2.0-flash-exp-image-generation",
    ]

    client = AsyncClient()
    for model_name in candidate_models:
        try:
            resp = await asyncio.wait_for(
                client.images.generate(
                    model=model_name,
                    prompt=prompt,
                    response_format="b64_json",
                ),
                timeout=120,
            )
            item = resp.data[0]
            b64 = getattr(item, "b64_json", None)
            if b64:
                return base64.b64decode(b64)
            url = getattr(item, "url", None)
            if url:
                async with aiohttp.ClientSession() as s:
                    async with s.get(url, timeout=aiohttp.ClientTimeout(total=60)) as r:
                        if r.status == 200:
                            return await r.read()
        except Exception as e:
            log.warning(f"g4f nano-banana ({model_name}) xato: {e}")
            continue
    return None


async def generate_image(prompt: str, lang: str, settings: Optional[dict] = None) -> Optional[bytes]:
    """
    Rasm yaratish zanjiri:
      1) g4f → Gemini 'Nano Banana' (BEPUL, API-keysiz)
      2) ModelsLab fallback (agar g4f ishlamasa)
    """
    if settings is None:
        settings = dict(DEFAULT_IMG_SETTINGS)
    enhanced = prompt
    if settings.get("auto_enhance_via_groq", False):
        enhanced = await enhance_image_prompt(prompt, lang)

    # 1) Birinchi urinish — g4f Nano Banana (bepul)
    log.info(f"g4f Nano-Banana image: {enhanced[:80]}")
    img = await g4f_nano_banana_generate(enhanced)
    if img:
        return img

    # 2) Fallback — ModelsLab
    log.info(f"Fallback → ModelsLab image: {enhanced[:80]}")
    return await modelslab_generate_image(enhanced, settings)


# ================================================================
#   VIDEO GENERATSIYA — ModelsLab (HappyHorse 1.0 T2V)
#   Hujjat: modelslab.com/models/alibaba_cloud/happyhorse-1.0-t2v/api
# ================================================================

async def modelslab_generate_video(prompt: str, settings: dict) -> Optional[str]:
    """ModelsLab v7 text-to-video. Natija: video URL (mp4)."""
    if not MODELSLAB_API_KEY:
        return None
    payload = {
        "key":                 MODELSLAB_API_KEY,
        "model_id":            settings.get("model_id", DEFAULT_VID_SETTINGS["model_id"]),
        "prompt":              prompt,
        "negative_prompt":     settings.get("negative_prompt", ""),
        "height":              settings.get("height", 512),
        "width":               settings.get("width", 512),
        "num_frames":          settings.get("num_frames", 25),
        "num_inference_steps": settings.get("num_inference_steps", 30),
        "guidance_scale":      settings.get("guidance_scale", 7.0),
        "fps":                 settings.get("fps", 8),
        "output_type":         "mp4",
    }
    headers = {"Content-Type": "application/json"}
    try:
        async with aiohttp.ClientSession() as s:
            async with s.post(MODELSLAB_VID_URL, json=payload, headers=headers,
                              timeout=aiohttp.ClientTimeout(total=180)) as r:
                data = await r.json()
                status = data.get("status")
                output = data.get("output") or []
                if status == "processing":
                    fetch_url = data.get("fetch_result")
                    if fetch_url:
                        done = await _modelslab_fetch_result(s, fetch_url)
                        if done:
                            output = done.get("output") or []
                            status = "success"
                if status == "success" and output:
                    return output[0] if isinstance(output, list) else output
                log.error(f"ModelsLab video error {r.status}: {str(data)[:400]}")
    except Exception as e:
        log.error(f"ModelsLab video exception: {e}")
    return None


# Eski nom — qolgan kod bilan moslik uchun
async def replicate_generate_video(prompt: str, settings: Optional[dict] = None) -> Optional[str]:
    if settings is None:
        settings = dict(DEFAULT_VID_SETTINGS)
    return await modelslab_generate_video(prompt, settings)


async def openai_audio_transcribe(raw: bytes) -> Optional[str]:
    if not OPENAI_API_KEY:
        return None
    try:
        audio_file      = io.BytesIO(raw)
        audio_file.name = "voice.ogg"
        response        = await openai.Audio.acreate(
            model=OPENAI_TRANSCRIBE_MODEL,
            file=audio_file,
        )
        return response.text.strip() if getattr(response, 'text', None) else None
    except Exception as e:
        log.error(f"OpenAI Audio transcription error: {e}")
        return None


async def openai_chat(messages: List[dict]) -> Optional[str]:
    if not OPENAI_API_KEY:
        return None
    try:
        response = await openai.ChatCompletion.acreate(
            model=OPENAI_CHAT_MODEL,
            messages=messages,
            temperature=TEMPERATURE,
        )
        return response.choices[0].message.content
    except Exception as e:
        log.error(f"OpenAI chat error: {e}")
        return None

# ================================================================
#                       FAYL HELPERS
# ================================================================

def extract_docx_text(raw: bytes) -> str:
    try:
        with zipfile.ZipFile(io.BytesIO(raw)) as zf:
            xml = zf.read("word/document.xml").decode("utf-8", errors="replace")
        text    = []
        in_tag  = False
        for ch in xml:
            if ch == "<":
                in_tag = True
                continue
            if ch == ">":
                in_tag = False
                text.append(" ")
                continue
            if not in_tag:
                text.append(ch)
        return " ".join("".join(text).split())
    except Exception:
        return ""

# ================================================================
#                       CHECKOUT.UZ
# ================================================================

async def co_create(amount: int, desc: str) -> Optional[dict]:
    headers = {
        "Authorization": f"Bearer {CHECKOUT_KEY}",
        "Content-Type":  "application/json",
    }
    try:
        async with aiohttp.ClientSession() as s:
            async with s.post(
                f"{CHECKOUT_BASE}/create_payment",
                json={"amount": amount, "description": desc},
                headers=headers,
                timeout=aiohttp.ClientTimeout(total=15),
            ) as r:
                data = await r.json(content_type=None)
                if data.get("status") == "success":
                    p = data.get("payment", {})
                    return {"url": p.get("_url", ""), "id": p.get("_uuid") or str(p.get("_id", ""))}
    except Exception as e:
        log.error(f"Checkout: {e}")
    return None


async def co_check(checkout_id: str) -> str:
    headers = {
        "Authorization": f"Bearer {CHECKOUT_KEY}",
        "Content-Type":  "application/json",
    }
    try:
        payload = ({"uuid": checkout_id} if "-" in str(checkout_id) else {"id": int(checkout_id)})
        async with aiohttp.ClientSession() as s:
            async with s.post(
                f"{CHECKOUT_BASE}/status_payment",
                json=payload, headers=headers,
                timeout=aiohttp.ClientTimeout(total=15),
            ) as r:
                data = await r.json(content_type=None)
                return str(data.get("data", {}).get("status", "pending")).lower()
    except Exception:
        return "error"

# ================================================================
#                       FSM STATES
# ================================================================

class ImageFlow(StatesGroup):
    enter_prompt = State()

class VideoFlow(StatesGroup):
    enter_prompt = State()

class CodeFlow(StatesGroup):
    chatting = State()

class ServerFlow(StatesGroup):
    wait_zip = State()

class AdminFlow(StatesGroup):
    broadcast = State()

# ================================================================
#                       KEYBOARDS
# ================================================================

def kb_main(lang: str, plan: str, admin: bool = False) -> InlineKeyboardMarkup:
    lb = {
        "uz": {
            "ai10": f"🟢 {BTN['bot']} AI 1.0", "ai11": f"🟣 {BTN['server']} AI 1.1",
            "img": f"🔵 {BTN['image']} Rasm yaratish", "code": "🟠 💻 Kod yozish",
            "video": "🔴 🎬 Video generatsiya", "deploy": f"🟢 {BTN['server']} Serverga qo'yish",
            "plans": f"🟣 {BTN['vip']} Tariflar", "clear": f"🔴 {BTN['trash']} Tarixni tozalash",
            "acc": f"🔵 {BTN['stats']} Hisobim", "lang": f"🟢 {BTN['lang']} Til",
            "help": "🟡 ❓ Yordam", "admin": f"⚫ {BTN['settings']} Admin Panel",
        },
        "ru": {
            "ai10": f"🟢 {BTN['bot']} AI 1.0", "ai11": f"🟣 {BTN['server']} AI 1.1",
            "img": f"🔵 {BTN['image']} Создать картинку", "code": "🟠 💻 Создать код",
            "video": "🔴 🎬 Генерация видео", "deploy": f"🟢 {BTN['server']} Деплой проекта",
            "plans": f"🟣 {BTN['vip']} Тарифы", "clear": f"🔴 {BTN['trash']} Очистить историю",
            "acc": f"🔵 {BTN['stats']} Мой аккаунт", "lang": f"🟢 {BTN['lang']} Язык",
            "help": "🟡 ❓ Помощь", "admin": f"⚫ {BTN['settings']} Панель администратора",
        },
        "en": {
            "ai10": f"🟢 {BTN['bot']} AI 1.0", "ai11": f"🟣 {BTN['server']} AI 1.1",
            "img": f"🔵 {BTN['image']} Generate Image", "code": "🟠 💻 Generate Code",
            "video": "🔴 🎬 Generate Video", "deploy": f"🟢 {BTN['server']} Deploy Project",
            "clear": f"🔴 {BTN['trash']} Clear History", "plans": f"🟣 {BTN['vip']} Plans",
            "acc": f"🔵 {BTN['stats']} My Account", "lang": f"🟢 {BTN['lang']} Language",
            "help": "🟡 ❓ Help", "admin": f"⚫ {BTN['settings']} Admin Panel",
        },
    }.get(lang, {})

    keyboard = [
        [
            ikb(lb.get("ai10", "🤖 AI 1.0"), callback_data="nav:ai10", emoji_key="bot", style="success"),
            ikb(lb.get("ai11", "🚀 AI 1.1"), callback_data="nav:ai11", emoji_key="server", style="primary"),
        ],
        [
            ikb(lb.get("img",  "📷 Rasm"), callback_data="nav:image", emoji_key="image", style="primary"),
            ikb(lb.get("code", "💻 Kod"), callback_data="nav:code", emoji_key="bot", style="warning"),
        ],
        [
            ikb(lb.get("video",  "🎬 Video"), callback_data="nav:video", emoji_key="image", style="danger"),
            ikb(lb.get("deploy", "🚀 Deploy"), callback_data="nav:deploy", emoji_key="server", style="success"),
        ],
        [
            ikb(lb.get("clear", "🗑 Tarix"), callback_data="nav:clear", emoji_key="trash", style="danger"),
            ikb(lb.get("plans", "🤴 Tariflar"), callback_data="nav:plans", emoji_key="vip", style="primary"),
        ],
        [
            ikb(lb.get("acc",  "▪️ Hisob"), callback_data="nav:account", emoji_key="stats", style="secondary"),
            ikb(lb.get("lang", "🌐 Til"), callback_data="nav:lang", emoji_key="lang", style="success"),
        ],
        [
            ikb(lb.get("help", "❓ Yordam"), callback_data="nav:help", emoji_key="message", style="secondary"),
            ikb(lb.get("api", "💬 API"), callback_data="nav:api", emoji_key="server", style="primary"),
        ],
    ]
    if admin:
        keyboard.append([
            ikb(lb.get("admin", "⚙️ Admin"), callback_data="nav:admin", emoji_key="settings", style="secondary")
        ])
    return InlineKeyboardMarkup(inline_keyboard=keyboard)


def kb_deploy(user_id: int, first_name: str, username: str, lang: str) -> InlineKeyboardMarkup:
    """Deploy WebApp tugmalari — birinchi fayldan."""
    lb = {
        "uz": {
            "all":    "🚀 Serverga qo'yish",
            "bot":    "🤖 Bot Deploy",
            "web":    "🌐 Web Deploy",
            "system": "⚙️ Tizim Deploy",
            "back":   "◀️ Orqaga",
        },
        "ru": {
            "all":    "🚀 Деплоить на сервер",
            "bot":    "🤖 Bot Deploy",
            "web":    "🌐 Web Deploy",
            "system": "⚙️ Система Deploy",
            "back":   "◀️ Назад",
        },
        "en": {
            "all":    "🚀 Deploy to Server",
            "bot":    "🤖 Bot Deploy",
            "web":    "🌐 Web Deploy",
            "system": "⚙️ System Deploy",
            "back":   "◀️ Back",
        },
    }.get(lang, {})

    return InlineKeyboardMarkup(inline_keyboard=[
        [InlineKeyboardButton(
            text=lb.get("all", "🚀 Deploy"),
            web_app=WebAppInfo(url=get_deploy_url(user_id, first_name, username))
        )],
        [
            InlineKeyboardButton(
                text=lb.get("bot", "🤖 Bot Deploy"),
                web_app=WebAppInfo(url=get_bot_deploy_url(user_id, first_name, username))
            ),
            InlineKeyboardButton(
                text=lb.get("web", "🌐 Web Deploy"),
                web_app=WebAppInfo(url=get_web_deploy_url(user_id, first_name, username))
            ),
        ],
        [InlineKeyboardButton(
            text=lb.get("system", "⚙️ Tizim Deploy"),
            web_app=WebAppInfo(url=get_system_deploy_url(user_id, first_name, username))
        )],
        [InlineKeyboardButton(text=lb.get("back", "◀️"), callback_data="back:main")],
    ])


def kb_models(lang: str, user_plan: str) -> InlineKeyboardMarkup:
    rows = []
    for key, info in GROQ_MODELS.items():
        req   = info["plan"]
        avail = (
            user_plan == "team" or
            (user_plan == "professional" and req in ("free", "premium", "professional")) or
            (user_plan == "free" and req == "free")
        )
        lock = "" if avail else " 🔒"
        rows.append([ikb(
            f"{'🟢' if avail else '🔴'} {info['name']}{lock} — {info['desc']}",
            callback_data=f"setmodel:{key}" if avail else f"locked:{req}",
            emoji_key="bot",
            style="success" if avail else "danger",
        )])
    back_txt = {"uz": "◀️ Orqaga", "ru": "◀️ Назад", "en": "◀️ Back"}.get(lang, "◀️")
    rows.append([ikb(back_txt, callback_data="back:main", style="secondary")])
    return InlineKeyboardMarkup(inline_keyboard=rows)


def kb_plans(lang: str) -> InlineKeyboardMarkup:
    rows = []
    labels = {
        "free": {"uz": f"{BTN['free']} Bepul", "ru": f"{BTN['free']} Бесплатно", "en": f"{BTN['free']} Free"},
        "professional": {"uz": f"{BTN['vip']} VIP", "ru": f"{BTN['vip']} VIP", "en": f"{BTN['vip']} VIP"},
        "team": {"uz": f"{BTN['team']} Team", "ru": f"{BTN['team']} Team", "en": f"{BTN['team']} Team"},
    }
    for k, info in PLANS.items():
        p_str = f"{info['price']//1000}K so'm/oy"
        if k == "free":
            p_str = "0 so'm"
        color = {"free": "🟢", "professional": "🟣", "team": "🔵"}.get(k, "🟡")
        label = labels.get(k, {}).get(lang, info[lang])
        rows.append([ikb(
            f"{color} {label} — {p_str}",
            callback_data=f"buyplan:{k}",
            emoji_key={"free": "free", "professional": "team", "professional_yearly": "team_yearly"}.get(k),
            style={"free": "success", "professional": "primary", "team": "warning"}.get(k, "secondary"),
        )])
    back = {"uz": "◀️ Orqaga", "ru": "◀️ Назад", "en": "◀️ Back"}.get(lang, "◀️")
    rows.append([ikb(back, callback_data="back:main", style="secondary")])
    return InlineKeyboardMarkup(inline_keyboard=rows)


def kb_lang() -> InlineKeyboardMarkup:
    return InlineKeyboardMarkup(inline_keyboard=[[
        ikb("🇺🇿 O'zbek", callback_data="setlang:uz", emoji_key="lang", style="success"),
        ikb("🇷🇺 Русский", callback_data="setlang:ru", emoji_key="lang", style="primary"),
        ikb("🇬🇧 English", callback_data="setlang:en", emoji_key="lang", style="secondary"),
    ]])


def kb_back(lang: str) -> InlineKeyboardMarkup:
    back = {"uz": "◀️ Orqaga", "ru": "◀️ Назад", "en": "◀️ Back"}.get(lang, "◀️")
    return InlineKeyboardMarkup(inline_keyboard=[[
        ikb(back, callback_data="back:main", style="secondary")
    ]])


def kb_code_exit(lang: str) -> InlineKeyboardMarkup:
    lb = {
        "uz": {"exit": "🔴 Chiqish", "clear": "🗑 Tarixni tozalash"},
        "ru": {"exit": "🔴 Выход",   "clear": "🗑 Очистить историю"},
        "en": {"exit": "🔴 Exit",    "clear": "🗑 Clear History"},
    }.get(lang, {"exit": "🔴 Exit", "clear": "🗑 Clear"})
    return InlineKeyboardMarkup(inline_keyboard=[[
        ikb(lb["exit"], callback_data="code:exit", style="danger"),
        ikb(lb["clear"], callback_data="code:clear", emoji_key="trash", style="danger"),
    ]])


def kb_pay(url: str, pay_id: str, lang: str) -> InlineKeyboardMarkup:
    pay_txt   = {"uz": "💳 To'lov qilish", "ru": "💳 Оплатить",   "en": "💳 Pay Now"}.get(lang, "💳")
    check_txt = {"uz": "✅ Tekshirish",     "ru": "✅ Проверить",  "en": "✅ Check"}.get(lang, "✅")
    return InlineKeyboardMarkup(inline_keyboard=[
        [ikb(pay_txt, url=url, emoji_key="vip", style="success")],
        [ikb(check_txt, callback_data=f"checkpay:{pay_id}", style="primary")],
        [ikb({"uz": "◀️ Orqaga", "ru": "◀️ Назад", "en": "◀️ Back"}.get(lang, "◀️"), callback_data="back:main", style="secondary")],
    ])

# ================================================================
#                       WELCOME
# ================================================================

async def send_welcome(target, user, lang: str, plan: str, admin: bool = False):
    used  = await db_get_usage(user["tg_id"])
    limit = get_limit(plan)
    name  = (user["full_name"] or "").split()[0] or "Foydalanuvchi"
    text  = t("welcome", lang, name=name, plan=PLANS[plan][lang], used=used, limit=limit)
    if isinstance(target, Message):
        await send_sticker_if_available(target.chat.id, "welcome")
        await target.answer(text, reply_markup=kb_main(lang, plan, admin))
    else:
        await safe_edit(target, text, kb_main(lang, plan, admin))

# ================================================================
#                       /start KOMANDASI
# ================================================================

@dp.message(CommandStart())
async def cmd_start(msg: Message, state: FSMContext):
    await state.clear()
    user = await ensure_user(msg)
    lang = get_lang(user)
    plan = get_plan(user)
    await send_welcome(msg, user, lang, plan, is_admin(msg.from_user.id))

# ================================================================
#                       NAVIGATION CALLBACKS
# ================================================================

@dp.callback_query(F.data == "back:main")
async def cb_back(call: CallbackQuery, state: FSMContext):
    await state.clear()
    await call.answer()
    user = await db_get_user(call.from_user.id)
    if not user:
        await call.message.answer("/start bosing")
        return
    lang = get_lang(user)
    plan = get_plan(user)

    used  = await db_get_usage(user["tg_id"])
    limit = get_limit(plan)
    name  = (user["full_name"] or "").split()[0] or "Foydalanuvchi"
    text  = t("welcome", lang, name=name, plan=PLANS[plan][lang], used=used, limit=limit)
    kb    = kb_main(lang, plan, is_admin(call.from_user.id))

    # Eski xabarni o'chirib yangi yuboramiz — xabarlar to'planmasin
    try:
        await call.message.delete()
    except Exception:
        pass
    await call.message.answer(text, parse_mode="HTML", reply_markup=kb)


@dp.callback_query(F.data == "nav:ai11")
async def cb_ai11(call: CallbackQuery):
    user = await db_get_user(call.from_user.id)
    lang = get_lang(user)
    await call.answer(t("ai11_soon", lang), show_alert=True)


@dp.callback_query(F.data == "nav:clear")
async def cb_clear(call: CallbackQuery):
    user = await db_get_user(call.from_user.id)
    lang = get_lang(user)
    await db_clear_history(call.from_user.id)
    await call.answer(t("clear_done", lang), show_alert=True)


@dp.callback_query(F.data == "nav:lang")
async def cb_lang(call: CallbackQuery):
    user = await db_get_user(call.from_user.id)
    lang = get_lang(user)
    await call.answer()
    await safe_edit(call.message, t("select_lang", lang), kb_lang())


@dp.callback_query(F.data.startswith("setlang:"))
async def cb_setlang(call: CallbackQuery):
    nl = call.data.split(":")[1]
    await db_set(call.from_user.id, "lang", nl)
    await call.answer(LANG_NAMES[nl])
    user = await db_get_user(call.from_user.id)
    await send_welcome(call.message, user, nl, get_plan(user))

# ── Deploy tugmasi ────────────────────────────────────────────────

@dp.callback_query(F.data == "nav:deploy")
async def cb_deploy_nav(call: CallbackQuery):
    user = await db_get_user(call.from_user.id)
    lang = get_lang(user)
    await call.answer()
    tg   = call.from_user
    txt  = {
        "uz": (
            "🚀 <b>Deploy — Serverga qo'yish</b>\n\n"
            "📌 <b>Qo'llab-quvvatlanadigan turlar:</b>\n"
            "├ 🤖 Telegram bot (AlwaysData)\n"
            "├ 🌐 Web sayt (Vercel / Render)\n"
            "└ ⚙️ Murakkab tizimlar (Docker / Render)\n\n"
            "👇 Quyidagi tugmalardan birini tanlang:"
        ),
        "ru": (
            "🚀 <b>Deploy — Установка на сервер</b>\n\n"
            "📌 <b>Поддерживаемые типы:</b>\n"
            "├ 🤖 Telegram бот (AlwaysData)\n"
            "├ 🌐 Веб-сайт (Vercel / Render)\n"
            "└ ⚙️ Сложные системы (Docker / Render)\n\n"
            "👇 Выберите один из вариантов:"
        ),
        "en": (
            "🚀 <b>Deploy — Install on Server</b>\n\n"
            "📌 <b>Supported types:</b>\n"
            "├ 🤖 Telegram bot (AlwaysData)\n"
            "├ 🌐 Website (Vercel / Render)\n"
            "└ ⚙️ Complex systems (Docker / Render)\n\n"
            "👇 Choose one of the options below:"
        ),
    }.get(lang, "🚀 Deploy")
    await safe_edit(
        call.message, txt,
        kb_deploy(tg.id, tg.first_name, tg.username or "", lang)
    )

# ── /deploy komandasi (matn orqali) ──────────────────────────────

@dp.message(Command("deploy"))
async def cmd_deploy(msg: Message, state: FSMContext):
    await state.clear()
    user = await ensure_user(msg)
    lang = get_lang(user)
    tg   = msg.from_user
    txt  = {
        "uz": "🚀 <b>Deploy turini tanlang:</b>",
        "ru": "🚀 <b>Выберите тип деплоя:</b>",
        "en": "🚀 <b>Choose deploy type:</b>",
    }.get(lang, "🚀 Deploy")
    await answer_msg(msg, txt, reply_markup=kb_deploy(tg.id, tg.first_name, tg.username or "", lang))

# ── AI 1.0 Model tanlash ─────────────────────────────────────────

@dp.callback_query(F.data == "nav:ai10")
async def cb_ai10(call: CallbackQuery):
    user = await db_get_user(call.from_user.id)
    lang = get_lang(user)
    plan = get_plan(user)
    await call.answer()
    hdr = {
        "uz": "🤖 <b>AI 1.0 — Model tanlang</b>\n\n<i>Barchasi bepul!</i>",
        "ru": "🤖 <b>AI 1.0 — Выберите модель</b>\n\n<i>Все бесплатно!</i>",
        "en": "🤖 <b>AI 1.0 — Select Model</b>\n\n<i>All free!</i>",
    }.get(lang, "🤖 Model:")
    await safe_edit(call.message, hdr, kb_models(lang, plan))


@dp.callback_query(F.data.startswith("setmodel:"))
async def cb_setmodel(call: CallbackQuery):
    key  = call.data.split(":")[1]
    user = await db_get_user(call.from_user.id)
    lang = get_lang(user)
    plan = get_plan(user)
    m    = GROQ_MODELS.get(key)
    if not m:
        await call.answer("❌", show_alert=True)
        return
    req   = m["plan"]
    avail = (
        plan == "team" or
        (plan == "professional" and req in ("free", "premium", "professional")) or
        (plan == "free" and req == "free")
    )
    if not avail:
        msg = {
            "uz": f"🔒 Bu model {req.capitalize()} tarif uchun!",
            "ru": f"🔒 Эта модель для тарифа {req.capitalize()}!",
            "en": f"🔒 This model requires {req.capitalize()} plan!",
        }.get(lang, "🔒")
        await call.answer(msg, show_alert=True)
        return
    await db_set(call.from_user.id, "model_key", key)
    await call.answer(f"✅ {m['name']}")
    txt = {
        "uz": f"✅ <b>{m['name']}</b> tanlandi!\n\n{m['desc']}\n\nEndi yozing!",
        "ru": f"✅ <b>{m['name']}</b> выбрана!\n\n{m['desc']}\n\nПишите!",
        "en": f"✅ <b>{m['name']}</b> selected!\n\n{m['desc']}\n\nStart writing!",
    }.get(lang, "✅")
    await safe_edit(call.message, txt, kb_back(lang))


@dp.callback_query(F.data.startswith("locked:"))
async def cb_locked(call: CallbackQuery):
    user = await db_get_user(call.from_user.id)
    lang = get_lang(user)
    req  = call.data.split(":")[1]
    msg  = {
        "uz": f"🔒 Bu model <b>{req.capitalize()}</b> tarif uchun.\n📋 Tariflar bo'limiga o'ting.",
        "ru": f"🔒 Эта модель для тарифа <b>{req.capitalize()}</b>.\n📋 Перейдите в тарифы.",
        "en": f"🔒 This model requires <b>{req.capitalize()}</b> plan.\n📋 Go to Plans.",
    }.get(lang, "🔒")
    await call.answer(msg[:200], show_alert=True)

# ── Video generatsiya ─────────────────────────────────────────────

def kb_video(lang: str) -> InlineKeyboardMarkup:
    """Video generatsiya bo'limi klaviaturasi."""
    lb = {
        "uz": {"gen": "🎬 Video yaratish", "back": "◀️ Orqaga"},
        "ru": {"gen": "🎬 Создать видео",  "back": "◀️ Назад"},
        "en": {"gen": "🎬 Generate Video", "back": "◀️ Back"},
    }.get(lang, {"gen": "🎬 Generate", "back": "◀️"})
    rows = [
        [InlineKeyboardButton(text=lb["gen"],  callback_data="video:gen")],
        [InlineKeyboardButton(text=lb["back"], callback_data="back:main")],
    ]
    if not MODELSLAB_API_KEY:
        rows = [[InlineKeyboardButton(text=lb["back"], callback_data="back:main")]]
    return InlineKeyboardMarkup(inline_keyboard=rows)


@dp.callback_query(F.data == "nav:video")
async def cb_video_nav(call: CallbackQuery, state: FSMContext):
    user = await db_get_user(call.from_user.id)
    lang = get_lang(user)
    await call.answer()

    if MODELSLAB_API_KEY:
        txt = {
            "uz": (
                "🎬 <b>Video Generatsiya</b>\n\n"
                "<blockquote>"
                "🤖 <b>ModelsLab — HappyHorse T2V</b> modeli\n"
                "📐 720p HD sifat\n"
                "⏱ Taxminan 1–3 daqiqa\n"
                "🆓 ModelsLab API"
                "</blockquote>\n\n"
                "📝 Video tavsifini yozing (ingliz yoki o'zbek tilida).\n\n"
                "<i>Misol: «dengiz bo'yida yuguruvchi it»</i>"
            ),
            "ru": (
                "🎬 <b>Генерация видео</b>\n\n"
                "<blockquote>"
                "🤖 <b>ModelsLab — HappyHorse T2V</b>\n"
                "📐 HD 720p качество\n"
                "⏱ Около 1–3 минут\n"
                "🆓 ModelsLab API"
                "</blockquote>\n\n"
                "📝 Опишите видео (на любом языке).\n\n"
                "<i>Пример: «собака бежит по пляжу»</i>"
            ),
            "en": (
                "🎬 <b>Video Generation</b>\n\n"
                "<blockquote>"
                "🤖 <b>ModelsLab — HappyHorse T2V</b>\n"
                "📐 HD 720p quality\n"
                "⏱ About 1–3 minutes\n"
                "🆓 ModelsLab API"
                "</blockquote>\n\n"
                "📝 Describe the video you want.\n\n"
                "<i>Example: «a dog running on a beach»</i>"
            ),
        }.get(lang, "🎬 Video Generation")
    else:
        txt = {
            "uz": (
                "🎬 <b>Video Generatsiya</b>\n\n"
                "Video yaratish uchun <b>Replicate API kaliti</b> kerak.\n\n"
                "📌 <b>ModelsLab kalitini sozlash:</b>\n"
                "1. <a href='https://modelslab.com'>modelslab.com</a> ga kiring\n"
                "2. Ro'yxatdan o'ting (bepul $5 kredit)\n"
                "3. Account → API tokens → kalit oling\n"
                "4. Botga <code>MODELSLAB_API_KEY</code> qo'shing\n\n"
                "🎬 Ishlatiladigan model: <code>happyhorse-1.0-t2v</code>"
            ),
            "ru": (
                "🎬 <b>Генерация видео</b>\n\n"
                "Для генерации видео нужен <b>Replicate API ключ</b>.\n\n"
                "📌 <b>Настроить ключ ModelsLab:</b>\n"
                "1. Зайдите на <a href='https://modelslab.com'>modelslab.com</a>\n"
                "2. Зарегистрируйтесь (бесплатно $5 кредит)\n"
                "3. Account → API tokens → получите ключ\n"
                "4. Добавьте <code>MODELSLAB_API_KEY</code> в бот\n\n"
                "🎬 Модель: <code>happyhorse-1.0-t2v</code>"
            ),
            "en": (
                "🎬 <b>Video Generation</b>\n\n"
                "You need a <b>Replicate API key</b> to generate videos.\n\n"
                "📌 <b>Configure ModelsLab key:</b>\n"
                "1. Go to <a href='https://modelslab.com'>modelslab.com</a>\n"
                "2. Sign up (free $5 credit included)\n"
                "3. Account → API tokens → get your key\n"
                "4. Add <code>MODELSLAB_API_KEY</code> to the bot\n\n"
                "🎬 Model used: <code>happyhorse-1.0-t2v</code>"
            ),
        }.get(lang, "🎬 Video Generation")

    await safe_edit(call.message, txt, kb_video_menu(lang))


@dp.callback_query(F.data == "video:gen")
async def cb_video_gen(call: CallbackQuery, state: FSMContext):
    user = await db_get_user(call.from_user.id)
    lang = get_lang(user)
    plan = get_plan(user)
    video_used = await db_get_video_usage(call.from_user.id, plan)
    video_limit = get_video_limit(plan)
    await call.answer()
    if video_used >= video_limit:
        await safe_edit(call.message, f"⚠️ <b>{t('video_limit_reached', lang, limit=video_limit)}</b>", kb_plans(lang))
        return
    txt = {
        "uz": "🎬 <b>Video tavsifini yozing:</b>\n\n<i>Misol: «oy yorug'ida suzayotgan qayiq»</i>",
        "ru": "🎬 <b>Опишите видео:</b>\n\n<i>Пример: «лодка плывёт в лунном свете»</i>",
        "en": "🎬 <b>Describe your video:</b>\n\n<i>Example: «a boat sailing in moonlight»</i>",
    }.get(lang, "🎬")
    await state.set_state(VideoFlow.enter_prompt)
    await safe_edit(call.message, txt, kb_back(lang))


@dp.message(VideoFlow.enter_prompt)
async def msg_video_prompt(msg: Message, state: FSMContext):
    user = await ensure_user(msg)
    lang = get_lang(user)
    plan = get_plan(user)
    await state.clear()
    prompt = (msg.text or "").strip()
    if not prompt:
        return
    video_used  = await db_get_video_usage(msg.from_user.id, plan)
    video_limit = get_video_limit(plan)
    if video_used >= video_limit:
        await answer_msg(msg, t("video_limit_reached", lang, limit=video_limit), reply_markup=kb_plans(lang))
        return

    # Promptni inglizchaga tarjima
    enhanced = await enhance_image_prompt(prompt, lang)
    vid_settings = await db_get_settings(msg.from_user.id, 'vid')

    wait_txt = {
        "uz": "🎬 <b>Video yaratilmoqda...</b>\n\n⏱ Bu 1–3 daqiqa vaqt olishi mumkin.\nIltimos kuting...",
        "ru": "🎬 <b>Создаётся видео...</b>\n\n⏱ Это займёт 1–3 минуты.\nПожалуйста, подождите...",
        "en": "🎬 <b>Generating video...</b>\n\n⏱ This may take 1–3 minutes.\nPlease wait...",
    }.get(lang, "🎬 Generating video...")
    wait_msg = await answer_msg(msg, wait_txt)
    await bot.send_chat_action(msg.chat.id, "upload_video")

    video_url = await modelslab_generate_video(enhanced, vid_settings)
    try:
        await wait_msg.delete()
    except Exception:
        pass

    if video_url:
        cap = {
            "uz": f"🎬 <b>Video tayyor!</b>\n📝 <i>{prompt[:80]}</i>",
            "ru": f"🎬 <b>Видео готово!</b>\n📝 <i>{prompt[:80]}</i>",
            "en": f"🎬 <b>Video ready!</b>\n📝 <i>{prompt[:80]}</i>",
        }.get(lang, "🎬 Done!")
        try:
            await bot.send_video(msg.chat.id, video=video_url, caption=cap)
        except Exception:
            # Video yuborib bo'lmasa — havolasini beramiz
            link_txt = {
                "uz": f"🎬 <b>Video tayyor!</b>\n\n📥 <a href='{video_url}'>Videoni yuklab olish</a>\n\n📝 <i>{prompt[:80]}</i>",
                "ru": f"🎬 <b>Видео готово!</b>\n\n📥 <a href='{video_url}'>Скачать видео</a>\n\n📝 <i>{prompt[:80]}</i>",
                "en": f"🎬 <b>Video ready!</b>\n\n📥 <a href='{video_url}'>Download video</a>\n\n📝 <i>{prompt[:80]}</i>",
            }.get(lang, "")
            await answer_msg(msg, link_txt)
        await db_inc_video_usage(msg.from_user.id)
    else:
        err = {
            "uz": (
                "⚠️ <b>Video yaratilmadi.</b>\n\n"
                "Sabab: MODELSLAB_API_KEY yo'q yoki limit tugagan.\n"
                "📌 <a href='https://modelslab.com'>modelslab.com</a> dan API kalit oling."
            ),
            "ru": (
                "⚠️ <b>Видео не создано.</b>\n\n"
                "Причина: MODELSLAB_API_KEY не задан или лимит исчерпан.\n"
                "📌 Получите ключ на <a href='https://modelslab.com'>modelslab.com</a>."
            ),
            "en": (
                "⚠️ <b>Video not generated.</b>\n\n"
                "Reason: MODELSLAB_API_KEY is missing or limit reached.\n"
                "📌 Get your key at <a href='https://modelslab.com'>modelslab.com</a>."
            ),
        }.get(lang, "⚠️ Video generation failed.")
        await answer_msg(msg, err)

# ── Code AI ───────────────────────────────────────────────────────

@dp.callback_query(F.data == "nav:code")
async def cb_code_nav(call: CallbackQuery, state: FSMContext):
    user = await db_get_user(call.from_user.id)
    lang = get_lang(user)
    await db_set(call.from_user.id, "model_key", "llama3_8b")
    _code_histories[call.from_user.id] = []
    await state.set_state(CodeFlow.chatting)
    await call.answer()
    greet = {
        "uz": (
            "💻 <b>CODE AI — Kod yozuvchi AI</b>\n\n"
            "⚡️ <b>LLaMA 3.1 8B</b> modeli kod yozish uchun tanlandi.\n"
            "📌 Python, JS, Go, Rust, C++, Java va boshqalar.\n\n"
            "<i>Yozishni boshlang yoki kod yuboring.</i>"
        ),
        "ru": (
            "💻 <b>CODE AI — ИИ для программирования</b>\n\n"
            "⚡️ <b>LLaMA 3.1 8B</b> теперь используется для кода.\n"
            "📌 Python, JS, Go, Rust, C++, Java и др.\n\n"
            "<i>Начните писать или отправьте код.</i>"
        ),
        "en": (
            "💻 <b>CODE AI — AI Coding Assistant</b>\n\n"
            "⚡️ <b>LLaMA 3.1 8B</b> is now active for code generation.\n"
            "📌 Python, JS, Go, Rust, C++, Java and more.\n\n"
            "<i>Start typing or send your code.</i>"
        ),
    }.get(lang, "💻 CODE AI started.")
    await safe_edit(call.message, greet, kb_code_exit(lang))

# ── Hisob ─────────────────────────────────────────────────────────

@dp.callback_query(F.data == "nav:account")
async def cb_account(call: CallbackQuery):
    user  = await db_get_user(call.from_user.id)
    lang  = get_lang(user)
    plan  = get_plan(user)
    used  = await db_get_usage(call.from_user.id)
    limit = get_limit(plan)
    mk    = user["model_key"] or DEFAULT_MODEL
    mn    = GROQ_MODELS.get(mk, GROQ_MODELS[DEFAULT_MODEL])["name"]
    until = user["plan_until"] or "—"
    txt   = {
        "uz": (
            f"📊 <b>Mening accountim</b>\n\n"
            f"📰 <b>{call.from_user.full_name}</b>\n"
            f"🆔 <code>{call.from_user.id}</code>\n"
            f"📋 Tarif: <b>{PLANS[plan]['uz']}</b>\n"
            f"📅 Tugaydi: <b>{until}</b>\n"
            f"🤖 Model: <b>{mn}</b>\n"
            f"📊 Bugungi: <b>{used}/{limit}</b>"
        ),
        "ru": (
            f"📊 <b>Мой аккаунт</b>\n\n"
            f"📰 <b>{call.from_user.full_name}</b>\n"
            f"🆔 <code>{call.from_user.id}</code>\n"
            f"📋 Тариф: <b>{PLANS[plan]['ru']}</b>\n"
            f"📅 До: <b>{until}</b>\n"
            f"🤖 Модель: <b>{mn}</b>\n"
            f"📊 Сегодня: <b>{used}/{limit}</b>"
        ),
        "en": (
            f"📊 <b>My Account</b>\n\n"
            f"📰 <b>{call.from_user.full_name}</b>\n"
            f"🆔 <code>{call.from_user.id}</code>\n"
            f"📋 Plan: <b>{PLANS[plan]['en']}</b>\n"
            f"📅 Until: <b>{until}</b>\n"
            f"🤖 Model: <b>{mn}</b>\n"
            f"📊 Today: <b>{used}/{limit}</b>"
        ),
    }.get(lang, "")
    await call.answer()
    await safe_edit(call.message, txt, kb_back(lang))

# ── Yordam ────────────────────────────────────────────────────────

@dp.callback_query(F.data == "nav:help")
async def cb_help(call: CallbackQuery):
    user = await db_get_user(call.from_user.id)
    lang = get_lang(user)
    txt  = {
        "uz": (
            "❓ <b>Yordam</b>\n\n"
            "💬 <b>Matn</b> — Istalgan savol yozing\n"
            "📄 <b>Fayl</b> — .py .js .txt .docx va boshqalar\n"
            "🖼 <b>Rasm</b> — Rasmni tavsiflab bering\n"
            "🎨 <b>/image</b> — Rasm yaratish\n"
            "🚀 <b>/deploy</b> — Loyihani serverga qo'yish\n\n"
            "/clear — Tarixni tozalash\n"
            "/model — Model tanlash\n"
            "/plans — Tariflar\n"
            "/code  — Kod yozuvchi AI\n"
            "/translate uz|ru|en [matn] — Tarjima"
        ),
        "ru": (
            "❓ <b>Помощь</b>\n\n"
            "💬 <b>Текст</b> — Любой вопрос\n"
            "📄 <b>Файл</b> — .py .js .txt .docx и др.\n"
            "🖼 <b>Фото</b> — Опишите изображение\n"
            "🎨 <b>/image</b> — Создать изображение\n"
            "🚀 <b>/deploy</b> — Деплой проекта на сервер\n\n"
            "/clear — Очистить историю\n"
            "/model — Выбор модели\n"
            "/plans — Тарифы\n"
            "/code  — ИИ для кода\n"
            "/translate uz|ru|en [текст] — Перевод"
        ),
        "en": (
            "❓ <b>Help</b>\n\n"
            "💬 <b>Text</b> — Ask anything\n"
            "📄 <b>File</b> — .py .js .txt .docx etc.\n"
            "🖼 <b>Photo</b> — Describe the image\n"
            "🎨 <b>/image</b> — Generate image\n"
            "🚀 <b>/deploy</b> — Deploy project to server\n\n"
            "/clear — Clear history\n"
            "/model — Select model\n"
            "/plans — Plans\n"
            "/code  — AI Coding Assistant\n"
            "/translate uz|ru|en [text] — Translate"
        ),
    }.get(lang, "")
    await call.answer()
    await safe_edit(call.message, txt, kb_back(lang))

# ── Tariflar ──────────────────────────────────────────────────────

@dp.callback_query(F.data == "nav:plans")
async def cb_plans(call: CallbackQuery):
    user = await db_get_user(call.from_user.id)
    lang = get_lang(user)
    txt  = {
        "uz": (
            f"{ce('vip', '🤴')} <b>Tariflar</b>\n\n"
            f"{ce('free', '🆓')} <b>Bepul</b> — 0 so'm\n"
            "  • Kuniga 30 ta so'rov\n"
            "  • Barcha bepul modellar\n"
            f"  • {ce('image', '📷')} Rasm yaratish ✅\n"
            f"  • {ce('file', '📁')} Fayl tahlili ✅\n\n"
            f"{ce('vip', '🤴')} <b>VIP</b> — 39,990 so'm/oy\n"
            "  • Kuniga 1,500 ta so'rov\n"
            "  • Kuchli modellar\n"
            "  • Ustuvor javob ✅\n\n"
            f"{ce('team', '👥')} <b>Team</b> — 79,990 so'm/oy\n"
            "  • Kuniga 15,000 ta so'rov\n"
            "  • Jamoa bilan ishlash ✅\n"
            "  • Barcha modellar\n"
            "  • Maksimal tezlik ✅"
        ),
        "ru": (
            f"{ce('vip', '🤴')} <b>Тарифы</b>\n\n"
            f"{ce('free', '🆓')} <b>Бесплатно</b> — 0 сум\n"
            "  • 30 запросов в день\n"
            "  • Все бесплатные модели\n"
            f"  • {ce('image', '📷')} Генерация изображений ✅\n\n"
            f"{ce('vip', '🤴')} <b>VIP</b> — 39 990 сум/мес\n"
            "  • 1,500 запросов в день\n"
            "  • Мощные модели\n"
            "  • Приоритетный ответ ✅\n\n"
            f"{ce('team', '👥')} <b>Team</b> — 79 990 сум/мес\n"
            "  • 15,000 запросов в день\n"
            "  • Работа с командой ✅\n"
            "  • Все модели\n"
            "  • Максимальная скорость ✅"
        ),
        "en": (
            f"{ce('vip', '🤴')} <b>Plans</b>\n\n"
            f"{ce('free', '🆓')} <b>Free</b> — 0 UZS\n"
            "  • 30 requests/day\n"
            "  • All free models\n"
            f"  • {ce('image', '📷')} Image generation ✅\n\n"
            f"{ce('vip', '🤴')} <b>VIP</b> — 39,990 UZS/month\n"
            "  • 1,500 requests/day\n"
            "  • Powerful models ✅\n\n"
            f"{ce('team', '👥')} <b>Team</b> — 79,990 UZS/month\n"
            "  • 15,000 requests/day\n"
            "  • Team collaboration ✅\n"
            "  • All models\n"
            "  • Maximum speed ✅"
        ),
    }.get(lang, "")
    await call.answer()
    await safe_edit(call.message, txt, kb_plans(lang))


@dp.callback_query(F.data.startswith("buyplan:"))
async def cb_buyplan(call: CallbackQuery):
    pk   = call.data.split(":")[1]
    user = await db_get_user(call.from_user.id)
    lang = get_lang(user)
    info = PLANS.get(pk)
    if not info:
        await call.answer("❌", show_alert=True)
        return
    if pk == "free":
        await db_set(call.from_user.id, "plan", "free")
        await call.answer("🆓 Bepul tarif tanlandi", show_alert=True)
        await send_welcome(call.message, user, lang, "free")
        return
    amount = info["price"]
    desc   = f"DEVELOPER AI {pk} — 1 oy"
    pay    = await co_create(amount, desc)
    if not pay:
        await call.answer(t("server_error", lang)[:200], show_alert=True)
        return
    await db_save_payment(call.from_user.id, pk, amount, pay["id"])
    txt = {
        "uz": f"💳 <b>{info['uz']}</b>\n\n💰 {amount:,} so'm/oy\n\nTo'lash uchun bosing:",
        "ru": f"💳 <b>{info['ru']}</b>\n\n💰 {amount:,} сум/мес\n\nНажмите для оплаты:",
        "en": f"💳 <b>{info['en']}</b>\n\n💰 {amount:,} UZS/month\n\nClick to pay:",
    }.get(lang, "")
    await call.answer()
    await safe_edit(call.message, txt, kb_pay(pay["url"], pay["id"], lang))


@dp.callback_query(F.data.startswith("checkpay:"))
async def cb_checkpay(call: CallbackQuery):
    cid  = call.data.split(":", 1)[1]
    user = await db_get_user(call.from_user.id)
    lang = get_lang(user)
    st   = await co_check(cid)
    if st in ("paid", "completed"):
        pay = await db_confirm_payment(cid)
        if pay:
            pk = pay["plan"]
            pi = PLANS.get(pk, {})
            ok = {
                "uz": f"🎉 <b>To'lov tasdiqlandi!</b>\n✅ {pi.get('uz', pk)} — 30 kun!",
                "ru": f"🎉 <b>Оплата подтверждена!</b>\n✅ {pi.get('ru', pk)} — 30 дней!",
                "en": f"🎉 <b>Payment confirmed!</b>\n✅ {pi.get('en', pk)} — 30 days!",
            }.get(lang, "✅")
            await call.answer("✅")
            await safe_edit(call.message, ok, kb_back(lang))
        else:
            await call.answer(
                {"uz": "Allaqachon aktivlashtirilgan!", "ru": "Уже активировано!", "en": "Already activated!"}[lang],
                show_alert=True
            )
    else:
        await call.answer(
            {"uz": "⏳ Hali to'lanmagan.", "ru": "⏳ Ещё не оплачено.", "en": "⏳ Not paid yet."}[lang],
            show_alert=True
        )

# ================================================================
#                       ADMIN PANEL
# ================================================================

async def send_admin_panel(msg: Message, state: FSMContext):
    if not is_admin(msg.from_user.id):
        return
    await state.clear()
    s           = await db_admin_stats()
    models_list = await groq_list_models()
    models_txt  = "\n".join(f"  • <code>{m}</code>" for m in models_list[:15])
    await msg.answer(
        (
            f"🛡️ <b>Admin Panel</b>\n\n"
            f"👥 Jami: <b>{s['total']}</b>\n"
            f"{ce('vip', '🤴')} VIP: <b>{s['vip']}</b>  |  {ce('team', '👥')} Team: <b>{s['team']}</b>\n"
            f"💬 Jami so'rovlar: <b>{s['msgs']}</b>\n"
            f"📊 Bugun: <b>{s['today']}</b>\n"
            f"💰 Daromad: <b>{s['rev']:,} so'm</b>\n\n"
            f"<b>Groq da mavjud modellar:</b>\n{models_txt}"
        ),
        reply_markup=InlineKeyboardMarkup(inline_keyboard=[
            [InlineKeyboardButton(text="📣 Broadcast",  callback_data="adm:bc")],
            [InlineKeyboardButton(text="📊 Statistics", callback_data="adm:stats")],
            [InlineKeyboardButton(text="◀️ Orqaga",    callback_data="back:main")],
        ])
    )


@dp.callback_query(F.data == "nav:admin")
async def cb_nav_admin(call: CallbackQuery, state: FSMContext):
    if not is_admin(call.from_user.id):
        await call.answer("❌ Access denied", show_alert=True)
        return
    await call.answer()
    await send_admin_panel(call.message, state)


@dp.callback_query(F.data == "adm:bc")
async def cb_adm_bc(call: CallbackQuery, state: FSMContext):
    if not is_admin(call.from_user.id):
        return
    await state.set_state(AdminFlow.broadcast)
    await call.answer()
    await safe_edit(call.message, "📣 Broadcast xabarini yozing:", None)


@dp.callback_query(F.data == "adm:stats")
async def cb_adm_stats(call: CallbackQuery, state: FSMContext):
    if not is_admin(call.from_user.id):
        return
    await call.answer()
    await send_admin_panel(call.message, state)


@dp.message(Command("admin"))
async def cmd_admin(msg: Message, state: FSMContext):
    if not is_admin(msg.from_user.id):
        return
    await send_admin_panel(msg, state)


@dp.message(AdminFlow.broadcast)
async def msg_broadcast(msg: Message, state: FSMContext):
    if not is_admin(msg.from_user.id):
        return
    await state.clear()
    text = msg.text or ""
    uids = await db_all_ids()
    sent = failed = 0
    sm   = await answer_msg(msg, f"📣 {len(uids)} ta foydalanuvchiga yuborilmoqda...")
    for uid in uids:
        try:
            await bot.send_message(uid, text)
            sent += 1
        except Exception:
            failed += 1
        await asyncio.sleep(0.04)
    try:
        await sm.edit_text(f"✅ Yuborildi: {sent} | ❌ Xato: {failed}")
    except Exception:
        pass


@dp.message(Command("broadcast"))
async def cmd_broadcast(msg: Message):
    if not is_admin(msg.from_user.id):
        return
    text = (msg.text or "").replace("/broadcast", "").strip()
    if not text:
        await answer_msg(msg, "❌ /broadcast [matn]")
        return
    uids = await db_all_ids()
    sent = failed = 0
    for uid in uids:
        try:
            await bot.send_message(uid, f"📣 <b>Xabar:</b>\n\n{text}")
            sent += 1
        except Exception:
            failed += 1
        await asyncio.sleep(0.05)
    await answer_msg(msg, f"✅ {sent} | ❌ {failed}")

# ================================================================
#                       RASM YARATISH HANDLERS
# ================================================================

@dp.callback_query(F.data == "nav:image")
async def cb_image_nav(call: CallbackQuery, state: FSMContext):
    user = await db_get_user(call.from_user.id)
    lang = get_lang(user)
    await call.answer()

    # Qaysi provayderlar faol ekanini ko'rsatamiz
    providers = []
    if TOGETHER_API_KEY:
        providers.append("⚡ Together AI (FLUX.1-schnell)")
    providers.append("🌐 Pollinations AI (limitsiz bepul)")
    if HF_API_KEY:
        providers.append("🤗 HuggingFace SDXL")
    if GEMINI_API_KEY:
        providers.append("✨ Gemini Flash")
    prov_str = "\n".join(f"  ✅ {p}" for p in providers)

    txt = {
        "uz": (
            f"🎨 <b>Rasm yaratish</b>\n\n"
            f"<blockquote>"
            f"🖼 1024×1024 HD sifat\n"
            f"🔁 Avtomatik provayderlar zanjiri\n"
            f"🆓 Bepul (limit: {FREE_IMAGE_LIMIT} ta/kun)"
            f"</blockquote>\n\n"
            f"<b>Faol provayderlar:</b>\n{prov_str}\n\n"
            f"📝 Rasmni tasvirlab yozing (O'zbek, Rus yoki Ingliz tilida):\n\n"
            f"<i>Misol: «ko'k osmonda uchayotgan ot»</i>"
        ),
        "ru": (
            f"🎨 <b>Создание изображения</b>\n\n"
            f"<blockquote>"
            f"🖼 Качество 1024×1024 HD\n"
            f"🔁 Автоматическая цепочка провайдеров\n"
            f"🆓 Бесплатно (лимит: {FREE_IMAGE_LIMIT}/день)"
            f"</blockquote>\n\n"
            f"<b>Активные провайдеры:</b>\n{prov_str}\n\n"
            f"📝 Опишите изображение (на любом языке):\n\n"
            f"<i>Пример: «лошадь летящая в синем небе»</i>"
        ),
        "en": (
            f"🎨 <b>Image Generation</b>\n\n"
            f"<blockquote>"
            f"🖼 1024×1024 HD quality\n"
            f"🔁 Automatic provider chain\n"
            f"🆓 Free (limit: {FREE_IMAGE_LIMIT}/day)"
            f"</blockquote>\n\n"
            f"<b>Active providers:</b>\n{prov_str}\n\n"
            f"📝 Describe the image (any language):\n\n"
            f"<i>Example: «a horse flying in blue sky»</i>"
        ),
    }.get(lang, "🎨")
    await state.set_state(ImageFlow.enter_prompt)
    await safe_edit(call.message, txt, kb_image_menu(lang))


@dp.message(Command("image"))
async def cmd_image(msg: Message, state: FSMContext):
    user   = await ensure_user(msg)
    lang   = get_lang(user)
    prompt = (msg.text or "").replace("/image", "").strip()
    if not prompt:
        await state.set_state(ImageFlow.enter_prompt)
        txt = {
            "uz": "🎨 Rasmni tasvirlab yozing:",
            "ru": "🎨 Опишите изображение:",
            "en": "🎨 Describe the image:",
        }.get(lang, "")
        await answer_msg(msg, txt, reply_markup=kb_back(lang))
        return
    await _do_image(msg, prompt, lang)


@dp.message(ImageFlow.enter_prompt)
async def msg_image_prompt(msg: Message, state: FSMContext):
    user = await ensure_user(msg)
    lang = get_lang(user)
    await state.clear()
    await _do_image(msg, msg.text or "", lang)


async def _do_image(msg: Message, prompt: str, lang: str):
    if not prompt.strip():
        return
    user = await ensure_user(msg)
    plan = get_plan(user)
    image_used = await db_get_image_usage(msg.from_user.id, plan)
    image_limit = get_image_limit(plan)
    if image_used >= image_limit:
        await answer_msg(msg, t("image_limit_reached", lang, limit=image_limit), reply_markup=kb_plans(lang))
        return
    wait_msg = await answer_msg(msg, t("image_gen", lang))
    await bot.send_chat_action(msg.chat.id, "upload_photo")
    await db_inc_image_usage(msg.from_user.id)
    user_settings = await db_get_settings(msg.from_user.id, 'img')
    img = await generate_image(prompt, lang, user_settings)
    try:
        await wait_msg.delete()
    except Exception:
        pass
    if img:
        cap = {
            "uz": f"🎨 <b>Tayyor!</b>\n📝 <i>{prompt[:80]}</i>",
            "ru": f"🎨 <b>Готово!</b>\n📝 <i>{prompt[:80]}</i>",
            "en": f"🎨 <b>Done!</b>\n📝 <i>{prompt[:80]}</i>",
        }.get(lang, "🎨")
        await send_sticker_if_available(msg.chat.id, "celebrate")
        await msg.answer_photo(types.BufferedInputFile(img, filename="image.jpg"), caption=cap)
    else:
        await answer_msg(msg, f"⚠️ <b>{t('server_error', lang)}</b>")


# ================================================================
#   MODELSLAB SOZLAMALARI (rasm + video) — har bir foydalanuvchi
# ================================================================

class ImgSettingsFlow(StatesGroup):
    enter_value = State()

class VidSettingsFlow(StatesGroup):
    enter_value = State()

_SETTINGS_LABELS = {
    "uz": {
        "title_img": f"{ce('settings', '⚙️')} <b>Rasm sozlamalari</b>",
        "title_vid": f"{ce('settings', '⚙️')} <b>Video sozlamalari</b>",
        "size": "📐 O'lcham", "steps": "🎯 Sifat (steps)",
        "guidance": "🧭 Guidance", "samples": "🖼 Soni",
        "frames": "🎞 Kadrlar", "fps": "⏱ FPS",
        "safety": "🛡 Xavfsizlik", "enhance": "✨ Auto-enhance",
        "model": f"{BTN['bot']} Model ID", "neg": "🚫 Negative prompt",
        "reset": "♻️ Defaultga qaytar", "back": "◀️ Orqaga",
        "open_settings": f"{BTN['settings']} Sozlamalar", "generate": f"{BTN['image']} Yaratish",
        "gen_video": "🎬 Yaratish",
        "on": "✅ Yoqilgan", "off": "❌ O'chirilgan",
        "saved": "✅ Saqlandi",
        "ask_model": f"{ce('bot', '🤖')} Yangi model ID kiriting (modelslab.com dan):",
        "ask_neg": "🚫 Yangi negative prompt kiriting (yoki «-» — bo'sh):",
        "ask_size_w": "📐 Eni (px) ni kiriting (256–2048):",
        "ask_size_h": "📐 Bo'yi (px) ni kiriting (256–2048):",
    },
    "ru": {
        "title_img": f"{ce('settings', '⚙️')} <b>Настройки изображения</b>",
        "title_vid": f"{ce('settings', '⚙️')} <b>Настройки видео</b>",
        "size": "📐 Размер", "steps": "🎯 Качество (steps)",
        "guidance": "🧭 Guidance", "samples": "🖼 Количество",
        "frames": "🎞 Кадры", "fps": "⏱ FPS",
        "safety": "🛡 Safety", "enhance": "✨ Auto-enhance",
        "model": f"{BTN['bot']} Model ID", "neg": "🚫 Negative prompt",
        "reset": "♻️ Сбросить", "back": "◀️ Назад",
        "open_settings": f"{BTN['settings']} Настройки", "generate": f"{BTN['image']} Создать",
        "gen_video": "🎬 Создать",
        "on": "✅ Вкл", "off": "❌ Выкл",
        "saved": "✅ Сохранено",
        "ask_model": f"{ce('bot', '🤖')} Введите Model ID (с modelslab.com):",
        "ask_neg": "🚫 Введите negative prompt (или «-»):",
        "ask_size_w": "📐 Ширина (px) 256–2048:",
        "ask_size_h": "📐 Высота (px) 256–2048:",
    },
    "en": {
        "title_img": f"{ce('settings', '⚙️')} <b>Image settings</b>",
        "title_vid": f"{ce('settings', '⚙️')} <b>Video settings</b>",
        "size": "📐 Size", "steps": "🎯 Quality (steps)",
        "guidance": "🧭 Guidance", "samples": "🖼 Samples",
        "frames": "🎞 Frames", "fps": "⏱ FPS",
        "safety": "🛡 Safety", "enhance": "✨ Auto-enhance",
        "model": f"{BTN['bot']} Model ID", "neg": "🚫 Negative prompt",
        "reset": "♻️ Reset to defaults", "back": "◀️ Back",
        "open_settings": f"{BTN['settings']} Settings", "generate": f"{BTN['image']} Generate",
        "gen_video": "🎬 Generate",
        "on": "✅ On", "off": "❌ Off",
        "saved": "✅ Saved",
        "ask_model": f"{ce('bot', '🤖')} Enter new Model ID (from modelslab.com):",
        "ask_neg": "🚫 Enter negative prompt (or «-» for empty):",
        "ask_size_w": "📐 Width (px) 256–2048:",
        "ask_size_h": "📐 Height (px) 256–2048:",
    },
}

def _L(lang: str, key: str) -> str:
    return _SETTINGS_LABELS.get(lang, _SETTINGS_LABELS["uz"]).get(key, key)


def kb_image_menu(lang: str) -> InlineKeyboardMarkup:
    return InlineKeyboardMarkup(inline_keyboard=[
        [InlineKeyboardButton(text=_L(lang, "open_settings"), callback_data="img_set:open")],
        [InlineKeyboardButton(text=_L(lang, "back"), callback_data="back:main")],
    ])


def kb_video_menu(lang: str) -> InlineKeyboardMarkup:
    lb = {"uz": "🎬 Video yaratish", "ru": "🎬 Создать видео", "en": "🎬 Generate Video"}.get(lang, "🎬")
    return InlineKeyboardMarkup(inline_keyboard=[
        [InlineKeyboardButton(text=lb, callback_data="video:gen")],
        [InlineKeyboardButton(text=_L(lang, "open_settings"), callback_data="vid_set:open")],
        [InlineKeyboardButton(text=_L(lang, "back"), callback_data="back:main")],
    ])


def _fmt_settings(s: dict, kind: str, lang: str) -> str:
    if kind == "img":
        return (
            f"{_L(lang,'title_img')}\n\n"
            f"<blockquote>"
            f"{ce('bot', '🤖')} <b>Model:</b> <code>{s.get('model_id')}</code>\n"
            f"📐 <b>{_L(lang,'size')}:</b> {s.get('width')}×{s.get('height')}\n"
            f"🎯 <b>{_L(lang,'steps')}:</b> {s.get('num_inference_steps')}\n"
            f"🧭 <b>{_L(lang,'guidance')}:</b> {s.get('guidance_scale')}\n"
            f"🖼 <b>{_L(lang,'samples')}:</b> {s.get('samples')}\n"
            f"🛡 <b>{_L(lang,'safety')}:</b> {_L(lang,'on') if s.get('safety_checker') else _L(lang,'off')}\n"
            f"✨ <b>{_L(lang,'enhance')}:</b> {_L(lang,'on') if s.get('enhance_prompt') else _L(lang,'off')}\n"
            f"🚫 <b>{_L(lang,'neg')}:</b> <i>{(s.get('negative_prompt') or '—')[:80]}</i>"
            f"</blockquote>"
        )
    return (
        f"{_L(lang,'title_vid')}\n\n"
        f"<blockquote>"
        f"{ce('bot', '🤖')} <b>Model:</b> <code>{s.get('model_id')}</code>\n"
        f"📐 <b>{_L(lang,'size')}:</b> {s.get('width')}×{s.get('height')}\n"
        f"🎞 <b>{_L(lang,'frames')}:</b> {s.get('num_frames')}\n"
        f"⏱ <b>{_L(lang,'fps')}:</b> {s.get('fps')}\n"
        f"🎯 <b>{_L(lang,'steps')}:</b> {s.get('num_inference_steps')}\n"
        f"🧭 <b>{_L(lang,'guidance')}:</b> {s.get('guidance_scale')}\n"
        f"🚫 <b>{_L(lang,'neg')}:</b> <i>{(s.get('negative_prompt') or '—')[:80]}</i>"
        f"</blockquote>"
    )


def kb_img_settings(lang: str) -> InlineKeyboardMarkup:
    rows = [
        [InlineKeyboardButton(text=_L(lang,"size"),     callback_data="img_set:size")],
        [InlineKeyboardButton(text=_L(lang,"steps"),    callback_data="img_set:steps"),
         InlineKeyboardButton(text=_L(lang,"guidance"), callback_data="img_set:guidance")],
        [InlineKeyboardButton(text=_L(lang,"samples"),  callback_data="img_set:samples"),
         InlineKeyboardButton(text=_L(lang,"safety"),   callback_data="img_set:safety_toggle")],
        [InlineKeyboardButton(text=_L(lang,"enhance"),  callback_data="img_set:enhance_toggle"),
         InlineKeyboardButton(text=_L(lang,"model"),    callback_data="img_set:model")],
        [InlineKeyboardButton(text=_L(lang,"neg"),      callback_data="img_set:neg"),
         InlineKeyboardButton(text=_L(lang,"reset"),    callback_data="img_set:reset")],
        [InlineKeyboardButton(text=_L(lang,"back"),     callback_data="nav:image")],
    ]
    return InlineKeyboardMarkup(inline_keyboard=rows)


def kb_vid_settings(lang: str) -> InlineKeyboardMarkup:
    rows = [
        [InlineKeyboardButton(text=_L(lang,"size"),     callback_data="vid_set:size")],
        [InlineKeyboardButton(text=_L(lang,"frames"),   callback_data="vid_set:frames"),
         InlineKeyboardButton(text=_L(lang,"fps"),      callback_data="vid_set:fps")],
        [InlineKeyboardButton(text=_L(lang,"steps"),    callback_data="vid_set:steps"),
         InlineKeyboardButton(text=_L(lang,"guidance"), callback_data="vid_set:guidance")],
        [InlineKeyboardButton(text=_L(lang,"model"),    callback_data="vid_set:model"),
         InlineKeyboardButton(text=_L(lang,"neg"),      callback_data="vid_set:neg")],
        [InlineKeyboardButton(text=_L(lang,"reset"),    callback_data="vid_set:reset")],
        [InlineKeyboardButton(text=_L(lang,"back"),     callback_data="nav:video")],
    ]
    return InlineKeyboardMarkup(inline_keyboard=rows)


def _kb_choices(prefix: str, options: List[str], lang: str) -> InlineKeyboardMarkup:
    rows, row = [], []
    for i, opt in enumerate(options, 1):
        row.append(InlineKeyboardButton(text=opt, callback_data=f"{prefix}:{opt}"))
        if i % 2 == 0:
            rows.append(row); row = []
    if row: rows.append(row)
    rows.append([InlineKeyboardButton(text=_L(lang,"back"), callback_data=f"{prefix.split(':')[0]}:open")])
    return InlineKeyboardMarkup(inline_keyboard=rows)


# ── /image_settings va /video_settings ──
@dp.message(Command("image_settings"))
async def cmd_img_settings(msg: Message, state: FSMContext):
    user = await ensure_user(msg); lang = get_lang(user)
    s = await db_get_settings(msg.from_user.id, "img")
    await answer_msg(msg, _fmt_settings(s, "img", lang), reply_markup=kb_img_settings(lang))

@dp.message(Command("video_settings"))
async def cmd_vid_settings(msg: Message, state: FSMContext):
    user = await ensure_user(msg); lang = get_lang(user)
    s = await db_get_settings(msg.from_user.id, "vid")
    await answer_msg(msg, _fmt_settings(s, "vid", lang), reply_markup=kb_vid_settings(lang))


@dp.callback_query(F.data == "img_set:open")
async def cb_img_set_open(call: CallbackQuery, state: FSMContext):
    user = await db_get_user(call.from_user.id); lang = get_lang(user)
    await call.answer()
    s = await db_get_settings(call.from_user.id, "img")
    await safe_edit(call.message, _fmt_settings(s, "img", lang), kb_img_settings(lang))

@dp.callback_query(F.data == "vid_set:open")
async def cb_vid_set_open(call: CallbackQuery, state: FSMContext):
    user = await db_get_user(call.from_user.id); lang = get_lang(user)
    await call.answer()
    s = await db_get_settings(call.from_user.id, "vid")
    await safe_edit(call.message, _fmt_settings(s, "vid", lang), kb_vid_settings(lang))


# ── Tezkor tanlovlar ko'rsatish (size/steps/...) ──
async def _show_choices(call: CallbackQuery, kind: str, key: str, lang: str):
    if key == "size":
        opts = [f"{w}x{h}" for (w,h) in (IMG_SIZE_PRESETS if kind=="img" else VID_SIZE_PRESETS)]
    elif key == "steps":
        opts = [str(x) for x in STEPS_PRESETS]
    elif key == "guidance":
        opts = [str(x) for x in GUIDANCE_PRESETS]
    elif key == "samples":
        opts = [str(x) for x in SAMPLES_PRESETS]
    elif key == "frames":
        opts = [str(x) for x in FRAMES_PRESETS]
    elif key == "fps":
        opts = [str(x) for x in FPS_PRESETS]
    else:
        opts = []
    prefix = f"{'img_set' if kind=='img' else 'vid_set'}_pick:{key}"
    await safe_edit(call.message, f"{_L(lang, key)} —", _kb_choices(prefix, opts, lang))


@dp.callback_query(F.data.startswith("img_set:"))
async def cb_img_set_action(call: CallbackQuery, state: FSMContext):
    user = await db_get_user(call.from_user.id); lang = get_lang(user)
    action = call.data.split(":", 1)[1]
    await call.answer()
    if action in ("size", "steps", "guidance", "samples"):
        await _show_choices(call, "img", action, lang); return
    if action == "safety_toggle":
        s = await db_get_settings(call.from_user.id, "img")
        s["safety_checker"] = not s.get("safety_checker", True)
        await db_save_settings(call.from_user.id, "img", s)
        await safe_edit(call.message, _fmt_settings(s, "img", lang), kb_img_settings(lang)); return
    if action == "enhance_toggle":
        s = await db_get_settings(call.from_user.id, "img")
        s["enhance_prompt"] = not s.get("enhance_prompt", True)
        await db_save_settings(call.from_user.id, "img", s)
        await safe_edit(call.message, _fmt_settings(s, "img", lang), kb_img_settings(lang)); return
    if action == "reset":
        await db_save_settings(call.from_user.id, "img", dict(DEFAULT_IMG_SETTINGS))
        s = await db_get_settings(call.from_user.id, "img")
        await safe_edit(call.message, _fmt_settings(s, "img", lang), kb_img_settings(lang)); return
    if action == "model":
        await state.set_state(ImgSettingsFlow.enter_value)
        await state.update_data(target="model_id")
        await safe_edit(call.message, _L(lang, "ask_model"), kb_img_settings(lang)); return
    if action == "neg":
        await state.set_state(ImgSettingsFlow.enter_value)
        await state.update_data(target="negative_prompt")
        await safe_edit(call.message, _L(lang, "ask_neg"), kb_img_settings(lang)); return


@dp.callback_query(F.data.startswith("vid_set:"))
async def cb_vid_set_action(call: CallbackQuery, state: FSMContext):
    user = await db_get_user(call.from_user.id); lang = get_lang(user)
    action = call.data.split(":", 1)[1]
    await call.answer()
    if action in ("size", "steps", "guidance", "frames", "fps"):
        await _show_choices(call, "vid", action, lang); return
    if action == "reset":
        await db_save_settings(call.from_user.id, "vid", dict(DEFAULT_VID_SETTINGS))
        s = await db_get_settings(call.from_user.id, "vid")
        await safe_edit(call.message, _fmt_settings(s, "vid", lang), kb_vid_settings(lang)); return
    if action == "model":
        await state.set_state(VidSettingsFlow.enter_value)
        await state.update_data(target="model_id")
        await safe_edit(call.message, _L(lang, "ask_model"), kb_vid_settings(lang)); return
    if action == "neg":
        await state.set_state(VidSettingsFlow.enter_value)
        await state.update_data(target="negative_prompt")
        await safe_edit(call.message, _L(lang, "ask_neg"), kb_vid_settings(lang)); return


@dp.callback_query(F.data.startswith("img_set_pick:"))
async def cb_img_set_pick(call: CallbackQuery, state: FSMContext):
    user = await db_get_user(call.from_user.id); lang = get_lang(user)
    _, key, value = call.data.split(":", 2)
    await call.answer(_L(lang, "saved"))
    s = await db_get_settings(call.from_user.id, "img")
    if key == "size" and "x" in value:
        w, h = value.split("x"); s["width"] = int(w); s["height"] = int(h)
    elif key == "steps":    s["num_inference_steps"] = int(value)
    elif key == "guidance": s["guidance_scale"] = float(value)
    elif key == "samples":  s["samples"] = int(value)
    await db_save_settings(call.from_user.id, "img", s)
    await safe_edit(call.message, _fmt_settings(s, "img", lang), kb_img_settings(lang))


@dp.callback_query(F.data.startswith("vid_set_pick:"))
async def cb_vid_set_pick(call: CallbackQuery, state: FSMContext):
    user = await db_get_user(call.from_user.id); lang = get_lang(user)
    _, key, value = call.data.split(":", 2)
    await call.answer(_L(lang, "saved"))
    s = await db_get_settings(call.from_user.id, "vid")
    if key == "size" and "x" in value:
        w, h = value.split("x"); s["width"] = int(w); s["height"] = int(h)
    elif key == "steps":    s["num_inference_steps"] = int(value)
    elif key == "guidance": s["guidance_scale"] = float(value)
    elif key == "frames":   s["num_frames"] = int(value)
    elif key == "fps":      s["fps"] = int(value)
    await db_save_settings(call.from_user.id, "vid", s)
    await safe_edit(call.message, _fmt_settings(s, "vid", lang), kb_vid_settings(lang))


@dp.message(ImgSettingsFlow.enter_value)
async def msg_img_set_value(msg: Message, state: FSMContext):
    user = await ensure_user(msg); lang = get_lang(user)
    data = await state.get_data(); target = data.get("target")
    await state.clear()
    val = (msg.text or "").strip()
    s = await db_get_settings(msg.from_user.id, "img")
    if target == "model_id" and val:
        s["model_id"] = val
    elif target == "negative_prompt":
        s["negative_prompt"] = "" if val == "-" else val
    await db_save_settings(msg.from_user.id, "img", s)
    await answer_msg(msg, _fmt_settings(s, "img", lang), reply_markup=kb_img_settings(lang))


@dp.message(VidSettingsFlow.enter_value)
async def msg_vid_set_value(msg: Message, state: FSMContext):
    user = await ensure_user(msg); lang = get_lang(user)
    data = await state.get_data(); target = data.get("target")
    await state.clear()
    val = (msg.text or "").strip()
    s = await db_get_settings(msg.from_user.id, "vid")
    if target == "model_id" and val:
        s["model_id"] = val
    elif target == "negative_prompt":
        s["negative_prompt"] = "" if val == "-" else val
    await db_save_settings(msg.from_user.id, "vid", s)
    await answer_msg(msg, _fmt_settings(s, "vid", lang), reply_markup=kb_vid_settings(lang))


# ================================================================
#                       VOICE HANDLER
# ================================================================

@dp.message(F.voice)
async def handle_voice(msg: Message, state: FSMContext):
    cur = await state.get_state()
    if cur:
        return
    user  = await ensure_user(msg)
    lang  = get_lang(user)
    plan  = get_plan(user)
    used  = await db_get_message_usage(msg.from_user.id, plan)
    limit = get_message_limit(plan)
    if used >= limit:
        await answer_msg(msg, t("limit_reached", lang, limit=limit), reply_markup=kb_plans(lang))
        return
    if not msg.voice:
        return
    await bot.send_chat_action(msg.chat.id, "typing")
    try:
        file       = await bot.get_file(msg.voice.file_id)
        data       = await bot.download_file(file.file_path)
        raw        = data.read()
        transcript = await openai_audio_transcribe(raw)
        if not transcript:
            await answer_msg(msg, t("server_error", lang))
            return
        history  = await db_get_history(msg.from_user.id)
        sys_p    = SYSTEM_PROMPT.get(lang, SYSTEM_PROMPT["uz"])
        messages = [{"role": "system", "content": sys_p}]
        messages.extend(history[-MAX_HISTORY * 2:])
        messages.append({"role": "user", "content": transcript})
        resp = await openai_chat(messages)
        if resp is None:
            await answer_msg(msg, t("server_error", lang))
            return
        await answer_msg(msg, f"🎧 <b>Transcription:</b>\n<code>{transcript}</code>")
        await answer_msg(msg, f"✅ <b>Javob:</b>\n\n{resp}")
        history.append({"role": "user",      "content": transcript})
        history.append({"role": "assistant", "content": resp})
        await db_save_history(msg.from_user.id, history)
        await db_inc_usage(msg.from_user.id)
    except Exception as e:
        log.error(f"Voice handling error: {e}")
        await answer_msg(msg, t("server_error", lang))

# ================================================================
#                       CODE AI
# ================================================================

_code_histories: Dict[int, List[dict]] = {}
MAX_CODE_HISTORY = 20


@dp.message(Command("code"))
async def cmd_code(msg: Message, state: FSMContext):
    await state.clear()
    user = await ensure_user(msg)
    await db_set(msg.from_user.id, "model_key", "llama3_8b")
    lang = get_lang(user)
    plan = get_plan(user)
    used  = await db_get_message_usage(msg.from_user.id, plan)
    limit = get_message_limit(plan)
    if used >= limit:
        await answer_msg(msg, t("limit_reached", lang, limit=limit), reply_markup=kb_plans(lang))
        return
    _code_histories[msg.from_user.id] = []
    await state.set_state(CodeFlow.chatting)
    inline_prompt = (msg.text or "").replace("/code", "", 1).strip()
    greet = {
        "uz": (
            "💻 <b>CODE AI — Kod yozuvchi AI</b>\n\n"
            "<blockquote>✅ Python, JS, Go, Rust, C++, Java va boshqalar\n"
            "✅ Kod yozish, debug, refaktorlash\n"
            "✅ Suhbat tarixi eslab qoladi</blockquote>\n\n"
            "💬 <b>Savolingizni yozing!</b>\n<i>Chiqish: /exit</i>"
        ),
        "ru": (
            "💻 <b>CODE AI — ИИ для программирования</b>\n\n"
            "<blockquote>✅ Python, JS, Go, Rust, C++, Java и другие\n"
            "✅ Написание, отладка, рефакторинг\n"
            "✅ Запоминает историю</blockquote>\n\n"
            "💬 <b>Напишите вопрос!</b>\n<i>Выход: /exit</i>"
        ),
        "en": (
            "💻 <b>CODE AI — AI Coding Assistant</b>\n\n"
            "<blockquote>✅ Python, JS, Go, Rust, C++, Java and more\n"
            "✅ Write, debug, refactor code\n"
            "✅ Remembers conversation history</blockquote>\n\n"
            "💬 <b>Write your question!</b>\n<i>Exit: /exit</i>"
        ),
    }.get(lang, "")
    if inline_prompt:
        await answer_msg(msg, greet, reply_markup=kb_code_exit(lang))
        await _handle_code_message(msg, inline_prompt, lang)
    else:
        await answer_msg(msg, greet, reply_markup=kb_code_exit(lang))


@dp.message(Command("exit"))
async def cmd_exit(msg: Message, state: FSMContext):
    cur = await state.get_state()
    if cur == CodeFlow.chatting.state:
        user = await ensure_user(msg)
        lang = get_lang(user)
        plan = get_plan(user)
        _code_histories.pop(msg.from_user.id, None)
        await state.clear()
        bye = {
            "uz": "✅ <b>Code AI sessiyasi yakunlandi.</b>\n\nAsosiy menyuga qaytdingiz.",
            "ru": "✅ <b>Сессия Code AI завершена.</b>\n\nВы вернулись в главное меню.",
            "en": "✅ <b>Code AI session ended.</b>\n\nReturned to main menu.",
        }.get(lang, "")
        await answer_msg(msg, bye, reply_markup=kb_main(lang, plan, is_admin(msg.from_user.id)))
    else:
        await cmd_start(msg, state)


@dp.callback_query(F.data == "code:exit")
async def cb_code_exit_btn(call: CallbackQuery, state: FSMContext):
    await call.answer()
    user = await db_get_user(call.from_user.id)
    lang = get_lang(user)
    plan = get_plan(user)
    _code_histories.pop(call.from_user.id, None)
    await state.clear()
    bye = {
        "uz": "✅ <b>Code AI sessiyasi yakunlandi.</b>",
        "ru": "✅ <b>Сессия Code AI завершена.</b>",
        "en": "✅ <b>Code AI session ended.</b>",
    }.get(lang, "")
    await safe_edit(call.message, bye, kb_main(lang, plan, is_admin(call.from_user.id)))


@dp.callback_query(F.data == "code:clear")
async def cb_code_clear(call: CallbackQuery):
    await call.answer()
    user = await db_get_user(call.from_user.id)
    lang = get_lang(user)
    _code_histories[call.from_user.id] = []
    msg_text = {
        "uz": "🗑 <b>Code AI tarixi tozalandi.</b> Davom eting!",
        "ru": "🗑 <b>История Code AI очищена.</b> Продолжайте!",
        "en": "🗑 <b>Code AI history cleared.</b> Continue!",
    }.get(lang, "")
    await answer_msg(call.message, msg_text, reply_markup=kb_code_exit(lang))


@dp.message(CodeFlow.chatting)
async def handle_code_chat(msg: Message, state: FSMContext):
    user = await ensure_user(msg)
    lang = get_lang(user)
    plan = get_plan(user)
    text = (msg.text or "").strip()
    if not text:
        return
    if text.lower() in ("/exit", "/start"):
        await cmd_exit(msg, state)
        return
    used  = await db_get_message_usage(msg.from_user.id, plan)
    limit = get_message_limit(plan)
    if used >= limit:
        await state.clear()
        _code_histories.pop(msg.from_user.id, None)
        await answer_msg(msg, t("limit_reached", lang, limit=limit), reply_markup=kb_plans(lang))
        return
    await _handle_code_message(msg, text, lang)


async def _handle_code_message(msg: Message, text: str, lang: str):
    uid     = msg.from_user.id
    history = _code_histories.get(uid, [])
    sys_p   = CODE_SYSTEM.get(lang, CODE_SYSTEM["uz"])
    messages = [{"role": "system", "content": sys_p}]
    messages.extend(history[-MAX_CODE_HISTORY * 2:])
    messages.append({"role": "user", "content": text})
    await bot.send_chat_action(msg.chat.id, "typing")
    resp = await groq_chat(messages, "llama3_70b")
    if resp == "__LIMIT__" or resp is None:
        await answer_msg(msg, t("server_error", lang))
        return
    history.append({"role": "user",      "content": text})
    history.append({"role": "assistant", "content": resp})
    if len(history) > MAX_CODE_HISTORY * 2:
        history = history[-MAX_CODE_HISTORY * 2:]
    _code_histories[uid] = history
    await db_inc_usage(uid)
    if len(resp) <= 4096:
        await answer_msg(msg, resp, reply_markup=kb_code_exit(lang))
    else:
        parts = [resp[i:i+4000] for i in range(0, len(resp), 4000)]
        for i, part in enumerate(parts):
            prefix = f"<i>({i+1}/{len(parts)})</i>\n\n" if len(parts) > 1 else ""
            kb     = kb_code_exit(lang) if i == len(parts) - 1 else None
            await answer_msg(msg, prefix + part, reply_markup=kb)
            if i < len(parts) - 1:
                await asyncio.sleep(0.3)
    log.info(f"CodeAI | User {uid} | {len(text)}→{len(resp)}")

# ================================================================
#                       ASOSIY XABAR HANDLERS
# ================================================================

@dp.message(F.text, StateFilter(None))
async def handle_text(msg: Message, state: FSMContext):
    cur = await state.get_state()
    if cur:
        return
    uid  = msg.from_user.id
    text = (msg.text or "").strip()
    if not text:
        return
    user = await ensure_user(msg)
    lang = get_lang(user)
    plan = get_plan(user)
    mkey = user["model_key"] or DEFAULT_MODEL
    used  = await db_get_message_usage(uid, plan)
    limit = get_message_limit(plan)
    if used >= limit:
        await answer_msg(msg, f"⚠️ <b>{t('limit_reached', lang, limit=limit)}</b>", reply_markup=kb_plans(lang))
        return
    await bot.send_chat_action(msg.chat.id, "typing")
    history  = await db_get_history(uid)
    sys_p    = SYSTEM_PROMPT.get(lang, SYSTEM_PROMPT["uz"])
    messages = [{"role": "system", "content": sys_p}]
    messages.extend(history[-MAX_HISTORY * 2:])
    messages.append({"role": "user", "content": text})
    resp = await groq_chat(messages, mkey, TOOLS)
    if resp == "__LIMIT__":
        await answer_msg(msg, t("limit_reached", lang, limit=limit), reply_markup=kb_plans(lang))
        return
    if resp is None:
        await answer_msg(msg, f"⚠️ <b>{t('server_error', lang)}</b>")
        return
    history.append({"role": "user",      "content": text})
    history.append({"role": "assistant", "content": resp})
    await db_save_history(uid, history)
    await db_inc_usage(uid)
    if len(resp) <= 4096:
        await answer_msg(msg, f"✅ <b>Javob:</b>\n\n{resp}")
    else:
        parts = [resp[i:i+4000] for i in range(0, len(resp), 4000)]
        for i, part in enumerate(parts):
            prefix = f"<i>({i+1}/{len(parts)})</i>\n\n" if len(parts) > 1 else ""
            await answer_msg(msg, prefix + part)
            if i < len(parts) - 1:
                await asyncio.sleep(0.3)
    mname = GROQ_MODELS.get(mkey, {}).get("name", mkey)
    log.info(f"User {uid} | {plan} | {mname} | {len(text)}→{len(resp)}")


@dp.message(F.photo)
async def handle_photo(msg: Message, state: FSMContext):
    cur = await state.get_state()
    if cur:
        return
    user  = await ensure_user(msg)
    lang  = get_lang(user)
    plan  = get_plan(user)
    used  = await db_get_message_usage(msg.from_user.id, plan)
    limit = get_message_limit(plan)
    if used >= limit:
        await answer_msg(msg, f"⚠️ <b>{t('limit_reached', lang, limit=limit)}</b>")
        return
    caption = msg.caption or {
        "uz": "Bu rasmda nima bor? Batafsil ayt.",
        "ru": "Что на этом фото? Опиши подробно.",
        "en": "What's in this image? Describe in detail.",
    }.get(lang, "")
    await bot.send_chat_action(msg.chat.id, "typing")
    history  = await db_get_history(msg.from_user.id)
    sys_p    = SYSTEM_PROMPT.get(lang, SYSTEM_PROMPT["uz"])
    messages = [{"role": "system", "content": sys_p}]
    messages.extend(history[-10:])
    messages.append({
        "role":    "user",
        "content": f"Foydalanuvchi rasm yubordi va shunday dedi: \"{caption}\". "
                   f"Rasmni ko'rolmasang ham, savolga javob ber yoki yordam ber."
    })
    mkey = user["model_key"] or DEFAULT_MODEL
    resp = await groq_chat(messages, mkey)
    if resp and resp != "__LIMIT__":
        history.append({"role": "user",      "content": f"[Rasm] {caption}"})
        history.append({"role": "assistant", "content": resp})
        await db_save_history(msg.from_user.id, history)
        await db_inc_usage(msg.from_user.id)
        await answer_msg(msg, resp[:4096])
    else:
        await answer_msg(msg, t("server_error", lang))


@dp.message(F.document)
async def handle_document(msg: Message, state: FSMContext):
    cur = await state.get_state()
    if cur and cur != ServerFlow.wait_zip.state:
        return
    user = await ensure_user(msg)
    lang = get_lang(user)
    plan = get_plan(user)
    used  = await db_get_message_usage(msg.from_user.id, plan)
    limit = get_message_limit(plan)
    if used >= limit:
        await answer_msg(msg, t("limit_reached", lang, limit=limit))
        return
    doc = msg.document
    if not doc:
        return
    # ZIP fayl (server deploy uchun)
    if doc.file_name and doc.file_name.lower().endswith(".zip"):
        await _handle_server_zip(msg, state)
        return
    if doc.file_size > 100_000:
        sz_err = {"uz": "❌ Fayl 100KB dan kichik bo'lishi kerak.",
                  "ru": "❌ Файл должен быть меньше 100 КБ.",
                  "en": "❌ File must be less than 100KB."}.get(lang, "")
        await answer_msg(msg, sz_err)
        return
    allowed = {
        ".txt", ".py", ".js", ".ts", ".json", ".md", ".html", ".css",
        ".xml", ".yaml", ".yml", ".csv", ".java", ".cpp", ".c", ".go",
        ".rs", ".php", ".swift", ".kt", ".dart", ".sql", ".sh", ".bat",
        ".docx", ".pdf",
    }
    fname = doc.file_name or "file"
    ext   = ("." + fname.rsplit(".", 1)[-1].lower()) if "." in fname else ""
    if ext not in allowed:
        await answer_msg(msg, f"❌ <code>{ext}</code> qo'llab-quvvatlanmaydi.")
        return
    await bot.send_chat_action(msg.chat.id, "typing")
    try:
        file = await bot.get_file(doc.file_id)
        data = await bot.download_file(file.file_path)
        raw  = data.read()
        if ext == ".docx":
            content = extract_docx_text(raw)
            if not content:
                await answer_msg(msg, {
                    "uz": "❌ .docx fayldan matn olinmadi.",
                    "ru": "❌ Не удалось извлечь текст из .docx.",
                    "en": "❌ Could not extract text from .docx.",
                }.get(lang, ""))
                return
        elif ext == ".pdf":
            await answer_msg(msg, {
                "uz": "❌ .pdf fayllar hozircha qo'llab-quvvatlanmaydi.",
                "ru": "❌ PDF файлы пока не поддерживаются.",
                "en": "❌ PDF files are not supported yet.",
            }.get(lang, ""))
            return
        else:
            content = raw.decode("utf-8", errors="replace")
    except Exception:
        await answer_msg(msg, t("server_error", lang))
        return
    caption     = msg.caption or {
        "uz": "Bu faylni tahlil qil va tushuntir.",
        "ru": "Проанализируй этот файл и объясни.",
        "en": "Analyze this file and explain it.",
    }.get(lang, "")
    user_prompt = f"{caption}\n\n```{ext[1:] if ext else ''}\n{content[:8000]}\n```"
    history     = await db_get_history(msg.from_user.id)
    sys_p       = SYSTEM_PROMPT.get(lang, SYSTEM_PROMPT["uz"])
    messages    = [{"role": "system", "content": sys_p}]
    messages.extend(history[-10:])
    messages.append({"role": "user", "content": user_prompt})
    mkey = user["model_key"] or DEFAULT_MODEL
    resp = await groq_chat(messages, mkey)
    if resp and resp != "__LIMIT__":
        history.append({"role": "user",      "content": f"[Fayl: {fname}] {caption}"})
        history.append({"role": "assistant", "content": resp})
        await db_save_history(msg.from_user.id, history)
        await db_inc_usage(msg.from_user.id)
        await answer_msg(msg, f"📄 <b>{fname}</b>\n\n<i>Fayl tahlili:</i>\n{resp[:4000]}")
    else:
        await answer_msg(msg, t("server_error", lang))


async def _handle_server_zip(msg: Message, state: FSMContext):
    """ZIP fayl — server deploy."""
    user = await ensure_user(msg)
    lang = get_lang(user)
    plan = get_plan(user)
    deploy_used = await db_get_deploy_usage(msg.from_user.id, plan)
    deploy_limit = get_deploy_limit(plan)
    if deploy_used >= deploy_limit:
        await answer_msg(msg, t("deploy_limit_reached", lang, limit=deploy_limit), reply_markup=kb_plans(lang))
        await state.clear()
        return
    doc  = msg.document
    if doc.file_size > 20_000_000:
        await answer_msg(msg, {
            "uz": "❌ Zip fayl 20MB dan kichik bo'lishi kerak.",
            "ru": "❌ Zip-файл должен быть меньше 20 МБ.",
            "en": "❌ Zip file must be smaller than 20MB.",
        }.get(lang, ""))
        return
    await bot.send_chat_action(msg.chat.id, "upload_document")
    try:
        file = await bot.get_file(doc.file_id)
        data = await bot.download_file(file.file_path)
        raw  = data.read()
        uploads   = Path("server_uploads")
        uploads.mkdir(exist_ok=True)
        save_name = f"{msg.from_user.id}_{int(time.time())}_{doc.file_name}"
        with open(uploads / save_name, "wb") as f:
            f.write(raw)
        target = "Vercel"
        try:
            with zipfile.ZipFile(io.BytesIO(raw)) as zf:
                names = [n.lower() for n in zf.namelist() if not n.endswith("/")]
                if any(n.endswith("bot.py") or n.endswith("main.py") for n in names):
                    target = "AlwaysData"
                if any(n.endswith("requirements.txt") for n in names):
                    req = zf.read(next(n for n in names if n.endswith("requirements.txt"))).decode("utf-8", errors="replace").lower()
                    if "aiogram" in req or "python-telegram-bot" in req:
                        target = "AlwaysData"
        except Exception:
            pass
        msg_text = {
            "uz": f"✅ <b>Loyihangiz qabul qilindi.</b>\n\n<b>{target}</b> uchun deploy qadamlarini tayyorlayman.",
            "ru": f"✅ <b>Проект принят.</b>\n\nПодготовлю шаги для деплоя на <b>{target}</b>.",
            "en": f"✅ <b>Your project is received.</b>\n\nPreparing deployment steps for <b>{target}</b>.",
        }.get(lang, "✅")
        await db_inc_deploy_usage(msg.from_user.id)
        await answer_msg(msg, msg_text, reply_markup=kb_back(lang))
    except Exception:
        await answer_msg(msg, t("server_error", lang))
    finally:
        await state.clear()

# ================================================================
#                       QO'SHIMCHA KOMANDALAR
# ================================================================

@dp.message(Command("clear"))
async def cmd_clear(msg: Message):
    user = await ensure_user(msg)
    lang = get_lang(user)
    await db_clear_history(msg.from_user.id)
    await answer_msg(msg, t("clear_done", lang),
                     reply_markup=kb_main(lang, get_plan(user), is_admin(msg.from_user.id)))


@dp.message(Command("model"))
async def cmd_model(msg: Message):
    user = await ensure_user(msg)
    lang = get_lang(user)
    plan = get_plan(user)
    hdr  = {
        "uz": "🤖 <b>Model tanlang:</b>",
        "ru": "🤖 <b>Выберите модель:</b>",
        "en": "🤖 <b>Select model:</b>",
    }.get(lang, "")
    await answer_msg(msg, hdr, reply_markup=kb_models(lang, plan))


@dp.message(Command("plans"))
async def cmd_plans_cmd(msg: Message):
    user = await ensure_user(msg)
    lang = get_lang(user)
    await answer_msg(msg,
                     {"uz": "📋 Tariflar:", "ru": "📋 Тарифы:", "en": "📋 Plans:"}.get(lang, ""),
                     reply_markup=kb_plans(lang))


@dp.message(Command("status"))
async def cmd_status(msg: Message):
    await msg.answer(
        "✅ Bot ishlayapti!\n\n"
        "📊 <b>Server holati:</b>\n"
        "├ AlwaysData: 🟢 Faol\n"
        "├ Vercel: 🟢 Faol\n"
        "└ Render: 🟢 Faol",
        parse_mode="HTML"
    )


@dp.message(Command("translate"))
async def cmd_translate(msg: Message, state: FSMContext):
    await state.clear()
    user  = await ensure_user(msg)
    lang  = get_lang(user)
    text  = (msg.text or "").strip()
    parts = text.split(maxsplit=2)
    if len(parts) < 3:
        usage = {
            "uz": "🔤 /translate uz|ru|en matn",
            "ru": "🔤 /translate uz|ru|en текст",
            "en": "🔤 /translate uz|ru|en text",
        }.get(lang, "")
        await answer_msg(msg, usage, reply_markup=kb_back(lang))
        return
    target    = parts[1].lower()
    body      = parts[2].strip()
    languages = {"uz": "Uzbek", "ru": "Russian", "en": "English"}
    if target not in languages:
        await answer_msg(msg, "❌ Til kodi uz, ru yoki en bo'lishi kerak.", reply_markup=kb_back(lang))
        return
    used  = await db_get_message_usage(msg.from_user.id, get_plan(user))
    limit = get_message_limit(get_plan(user))
    if used >= limit:
        await answer_msg(msg, t("limit_reached", lang, limit=limit), reply_markup=kb_plans(lang))
        return
    await bot.send_chat_action(msg.chat.id, "typing")
    messages = [
        {"role": "system", "content": (
            "You are a professional translator. Translate the user text into the requested language, "
            "preserve meaning and tone, and return only the translated text."
        )},
        {"role": "user", "content": f"Translate to {languages[target]}:\n{body}"},
    ]
    resp = await groq_chat(messages, "llama3_8b")
    if resp is None or resp == "__LIMIT__":
        await answer_msg(msg, t("server_error", lang))
        return
    history = await db_get_history(msg.from_user.id)
    history.append({"role": "user",      "content": f"[Translate to {target}] {body}"})
    history.append({"role": "assistant", "content": resp})
    await db_save_history(msg.from_user.id, history)
    await db_inc_usage(msg.from_user.id)
    await answer_msg(msg, resp)

# ================================================================
#                       WEBHOOK / STARTUP
# ================================================================

async def on_startup(app: web.Application):
    if WEBHOOK_HOST:
        webhook_url = f"{WEBHOOK_HOST}{WEBHOOK_PATH}"
        await bot.set_webhook(url=webhook_url, secret_token=BOT_WEBHOOK_SECRET)
        log.info(f"Webhook o'rnatildi: {webhook_url}")


async def on_shutdown(app: web.Application):
    await bot.session.close()


def run_webhook():
    app = web.Application()
    app.on_startup.append(on_startup)
    app.on_shutdown.append(on_shutdown)
    handler = SimpleRequestHandler(dispatcher=dp, bot=bot, secret_token=BOT_WEBHOOK_SECRET)
    handler.register(app, path=WEBHOOK_PATH)
    setup_application(app, dp, bot=bot)
    web.run_app(app, host=HOST, port=PORT)


async def run_polling():
    await bot.delete_webhook(drop_pending_updates=True)
    log.info("Bot polling rejimida ishga tushdi...")
    await dp.start_polling(bot, allowed_updates=dp.resolve_used_update_types())

# ================================================================
#                       MAIN
# ================================================================

async def main():
    await init_db()
    await init_browser()
    log.info("DEVELOPER AI Bot ishga tushdi ✓")
    try:
        me = await bot.get_me()
    except Exception as exc:
        log.error("Telegram API bilan ulanayotganda xato yuz berdi. Internet va DNS sozlamalarini tekshiring.")
        log.exception(exc)
        try:
            await bot.session.close()
        except Exception:
            pass
        return

    log.info(f"Bot: @{me.username}")
    models = await groq_list_models()
    log.info(f"Groq models available: {len(models)} ta")
    for aid in ADMIN_IDS:
        try:
            await bot.send_message(
                aid,
                f"✅ <b>DEVELOPER AI ishga tushdi!</b>\n"
                f"🕐 {datetime.now().strftime('%d.%m.%Y %H:%M')}\n"
                f"🤖 {len(GROQ_MODELS)} ta model | 3 tarif\n"
                f"🌐 Groq modellari: {len(models)} ta\n"
                f"🚀 Deploy WebApp: {DASHBOARD_URL}"
            )
        except Exception:
            pass
    if WEBHOOK_HOST:
        log.info("Webhook rejimida ishga tushirilmoqda...")
        run_webhook()
    else:
        log.info("Polling rejimida ishga tushirilmoqda...")
        await run_polling()


if __name__ == "__main__":
    asyncio.run(main())