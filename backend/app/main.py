from fastapi import FastAPI

app = FastAPI(title="Sahithya Samanvaya API")


@app.get("/api/health")
def health():
    return {"status": "ok"}