FROM golang:1.27-alpine AS builder
WORKDIR /src

COPY go.mod go.sum ./
COPY internal/generator/ ./internal/generator/
COPY internal/version/ ./internal/version/
COPY generator/main.go ./generator/main.go

ARG VERSION=dev
ARG COMMIT=unknown
RUN CGO_ENABLED=0 go build \
    -ldflags="-s -w \
      -X CBCTF/internal/version.Version=${VERSION} \
      -X CBCTF/internal/version.Commit=${COMMIT}" \
    -trimpath -o /out/generator ./generator

FROM scratch
COPY --from=builder /out/generator /app/generator
ENTRYPOINT ["/app/generator"]
