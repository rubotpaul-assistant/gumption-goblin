FROM node:24-bookworm AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY tsconfig.json ./
COPY src ./src
RUN ./node_modules/.bin/tsc && npm prune --omit=dev --no-audit --no-fund

FROM node:24-bookworm-slim
# ca-certificates: the gateway verifies the account service's certificate, and
# this base image ships none.
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates python3 util-linux && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY dashboard ./dashboard
COPY gateway.py railway-entrypoint.sh ./
ENV WORKSHOP_PRODUCT=gumption \
    WORKSHOP_COMMAND="/usr/local/bin/node /app/dist/index.js --workshop-mcp" \
    WORKSHOP_READ_TOOLS=gumption_get_current_prompt,gumption_get_attempt,gumption_list_attempts,gumption_list_prompts,gumption_get_preferences,gumption_list_reminders,gumption_list_reminder_inbox,gumption_get_progress,gumption_export_data,gumption_show_dashboard,gumption_show_history
ENTRYPOINT ["/bin/sh", "/app/railway-entrypoint.sh"]
CMD ["python3", "/app/gateway.py"]
