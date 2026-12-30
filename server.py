import uvicorn
from app.setup.settings import server, debug
if __name__ == "__main__":
    # RequestLogMiddleware logs the requests, with their time
    uvicorn.run("app.api:app", host=server["host"], port=int(server["port"]), reload=debug, access_log=False)
