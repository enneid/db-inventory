from typing import List
from fastapi import Depends
from sqlalchemy.orm import Session
#from fastapi.middleware.cors import CORSMiddleware


from . import cruds, models, schemes
from app.setup.fastapi import app, db_session
from app.routes import department_router, entry_router, resource_router, user_router
from app.authentication import auth_router
from app.errors import register_error_handlers
from app.setup.settings import auth


# origins = [
#     "http://localhost:3000",
#     "localhost:3000"
# ]


# app.add_middleware(
#     CORSMiddleware,
#     allow_origins=origins,
#     allow_credentials=True,
#     allow_methods=["*"],
#     allow_headers=["*"]
# ) 


from fastapi.middleware.cors import CORSMiddleware



# Never "*": together with allow_credentials it lets any page send requests with the user's cookies.
origins = [origin.strip() for origin in auth["allowed_origins"].split(",") if origin.strip()]

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.get("/", tags=["root"])
def read_root() -> dict:
    return {"message": "Welcome to your todo list."}




  

register_error_handlers(app)

app.include_router(auth_router)
app.include_router(user_router)
app.include_router(department_router)
app.include_router(resource_router)
app.include_router(entry_router)