# ============================================================
# Stage 1: Build — cài dependencies
# ============================================================
FROM node:20-alpine AS builder

WORKDIR /app

# Copy package files trước để tận dụng Docker layer cache
COPY package*.json ./

# Chỉ cài production dependencies
RUN npm ci --omit=dev

# ============================================================
# Stage 2: Runtime — image nhẹ nhất có thể
# ============================================================
FROM node:20-alpine

WORKDIR /app

# Copy node_modules từ builder stage
COPY --from=builder /app/node_modules ./node_modules

# Copy toàn bộ source code
COPY . .

# Expose port ứng dụng
EXPOSE 5001

# Tự động kiểm tra sức khỏe container (hỗ trợ cả Docker Desktop & Production)
HEALTHCHECK --interval=30s --timeout=5s --start-period=45s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:' + (process.env.PORT || 5001) + '/').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

# Chạy ứng dụng
CMD ["node", "./src/index.js"]
