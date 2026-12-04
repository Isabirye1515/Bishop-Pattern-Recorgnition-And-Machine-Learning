import os
import time
from google import genai
from google.genai import types, errors
from dotenv import load_dotenv

# 1. Load the API key from your .env file
load_dotenv()

# 2. Initialize the client using the 'v1beta' API version (required for newer models)
client = genai.Client(
    http_options=types.HttpOptions(api_version='v1beta')
)

# 3. Use the model the API explicitly recommends
model_name = "gemini-3.8-flash" 

# 4. Retry configuration to handle temporary 503 "high demand" spikes
max_retries = 5
delay = 2  # Start with a 2-second delay

for attempt in range(max_retries):
    try:
        print(f"Attempting to generate content (Attempt {attempt + 1}/{max_retries})...")
        
        response = client.models.generate_content(
            model=model_name,
            contents="Explain how a transformer model works in three bullet points."
        )
        
        # If the code reaches here, it succeeded!
        print("\n--- Success! ---")
        print(response.text)
        break 
        
    except errors.ServerError as e:
        # This catches the 503 UNAVAILABLE error
        print(f"Server busy (503). Waiting {delay} seconds before retrying...")
        time.sleep(delay)
        delay *= 2  # Exponential backoff: 2s, 4s, 8s, 16s
        
    except Exception as e:
        # Catch any other unexpected errors (like 401 Invalid Key)
        print(f"An unexpected error occurred: {e}")
        break
else:
    print("Failed to get a response after maximum retries. The model may be under sustained heavy load.")