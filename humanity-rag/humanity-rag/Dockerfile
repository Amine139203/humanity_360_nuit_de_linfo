FROM nvidia/cuda:11.8.0-cudnn8-runtime-ubuntu22.04
RUN apt-get update -y && apt-get install -y python3-pip python3-dev curl build-essential
COPY . /src
WORKDIR /src
RUN pip3 install -r requirements.txt --default-timeout=1000 --no-cache-dir
RUN curl -fsSL https://ollama.com/install.sh | sh
EXPOSE 5000
RUN chmod +x /src/start_services.sh
CMD ["/src/start_services.sh"]
