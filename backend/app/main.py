# app/main.py
import asyncio
from contextlib import asynccontextmanager
import logging
from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware
from app.api.v1.api import api_router
from app.core.config import settings
from app.services.neural_stride_analyzer import get_legraise_classifier

logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    clf_pack = await asyncio.to_thread(get_legraise_classifier)
    if clf_pack is not None:
        logger.info("[NeuralStride] CNN-LSTM ONNX classifier preloaded & warmed up")
        print("[NeuralStride] CNN-LSTM ONNX classifier preloaded & warmed up", flush=True)
    yield


app = FastAPI(title=settings.PROJECT_NAME, lifespan=lifespan)

# --- GZIP MIDDLEWARE ---
app.add_middleware(GZipMiddleware, minimum_size=1000)

# --- CORS MIDDLEWARE ---
origins = [
    "http://localhost:5173",  # Vite default
    "http://localhost:3000",  # Create React App default
    "http://127.0.0.1:5173",
    "http://127.0.0.1:3000",
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],      # Allows all methods (GET, POST, PUT, DELETE, OPTIONS)
    allow_headers=["*"],      # Allows all headers (including Authorization)
)

@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    logger.exception(f"Unhandled error on {request.method} {request.url.path}: {exc}")
    return JSONResponse(
        status_code=500,
        content={"detail": "Internal server error. Please check server logs."},
    )


app.include_router(api_router, prefix=settings.API_V1_STR)

@app.get("/")
async def root():
    return {"message": "Physio Platform API is running"}