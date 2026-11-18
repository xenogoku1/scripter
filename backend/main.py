from fastapi import FastAPI, APIRouter, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware
from supabase import create_client

from database import supabase  # still used by the non-auth endpoints
from schemas import UserRegister, UserLogin, ScriptCreate, AudioNoteCreate

import os


app = FastAPI(title="Scripter API", version="1.0.0")


# Frontend configuration
FRONTEND_URL = os.getenv(
    "FRONTEND_URL",
    "http://localhost:5173"
).rstrip("/")


# CORS configuration
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        FRONTEND_URL
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# -----------------------------------
# Auth client
# -----------------------------------
# A brand-new client per request. supabase-py stores the signed-in user's session
# on the client object, so reusing one global client for logins would let one
# user's session leak into other requests. Match these env var names to database.py.
SUPABASE_URL = os.getenv("SUPABASE_URL")
SUPABASE_KEY = os.getenv("SUPABASE_KEY")


def auth_client():
    return create_client(SUPABASE_URL, SUPABASE_KEY)


router = APIRouter(prefix="/auth", tags=["Auth"])


@app.get("/")
def read_root():
    return {
        "message": "Scripter FastAPI Backend is live! 🚀"
    }


# -----------------------------------
# AUTHENTICATION ENDPOINTS
# -----------------------------------


@router.post("/register", status_code=status.HTTP_201_CREATED)
def register_user(user: UserRegister):
    """
    Registers a new user with Supabase Auth.
    Saves their custom username in user_metadata.
    """

    try:
        response = auth_client().auth.sign_up({
            "email": user.email,
            "password": user.password,
            "options": {
                "data": {
                    "username": user.username
                }
            }
        })

        if not response.user:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Registration failed. User could not be created."
            )

        return {
            "message": "User registered successfully. Please check your email for verification if enabled.",
            "user_id": response.user.id,
            "username": response.user.user_metadata.get("username")
        }

    except HTTPException:
        raise

    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(e)
        )


@router.post("/login")
def login_user(user: UserLogin):
    """
    Authenticates a user and returns their Supabase session
    and registered username.
    """

    try:
        response = auth_client().auth.sign_in_with_password({
            "email": user.email,
            "password": user.password
        })

        if not response.session or not response.user:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid email or password."
            )

        # Retrieve actual username from Supabase metadata
        metadata = response.user.user_metadata or {}

        username = (
            metadata.get("username")
            or metadata.get("full_name")
            or metadata.get("name")
        )

        if not username:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Username not found in your account metadata."
            )

        return {
            "message": "Login successful",
            "access_token": response.session.access_token,
            "refresh_token": response.session.refresh_token,
            "user_id": response.user.id,
            "username": username,
            "email": response.user.email
        }

    except HTTPException:
        raise

    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(e)
        )


# -----------------------------------
# GOOGLE OAUTH
# -----------------------------------
# Removed: Google sign-in now starts in the browser (supabase.auth.signInWithOAuth),
# which is instant and keeps the PKCE verifier where it belongs.
# This endpoint is no longer needed.


# -----------------------------------
# FORGOT PASSWORD
# -----------------------------------


@router.post("/forgot-password")
def forgot_password(data: dict):

    email = data.get("email")

    if not email:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Email is required."
        )

    try:
        auth_client().auth.reset_password_for_email(
            email,
            options={
                "redirect_to": f"{FRONTEND_URL}/reset-password"
            }
        )

        return {
            "message": "Password reset link sent successfully. Check your email."
        }

    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(e)
        )


# -----------------------------------
# HEALTH CHECK
# -----------------------------------


@app.get("/ping")
def keep_alive():
    """Lightweight endpoint to keep Render from sleeping."""

    return {
        "status": "alive",
        "service": "Scripter API"
    }


# IMPORTANT: include the router LAST. FastAPI only copies the routes that already
# exist when include_router() runs, so including it earlier silently dropped any
# route declared on the router after that line.
app.include_router(router)