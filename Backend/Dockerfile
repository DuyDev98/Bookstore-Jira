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

# Chạy ứng dụng
CMD ["node", "./src/index.js"]
