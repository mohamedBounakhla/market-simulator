#!/bin/bash

# Script to create a new module with DDD structure
# To be placed at the root of the project

# Text colors
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Ask for module name
echo -e "${YELLOW}Enter the name of the new module:${NC}"
read MODULE_NAME

# Validate module name
if [ -z "$MODULE_NAME" ]; then
    echo "Module name cannot be empty. Exiting."
    exit 1
fi

# Define the base directory
BASE_DIR="./src/$MODULE_NAME"

# Check if the module already exists
if [ -d "$BASE_DIR" ]; then
    echo "A module with the name '$MODULE_NAME' already exists. Exiting."
    exit 1
fi

# Create the module structure
echo "Creating module structure for '$MODULE_NAME'..."

# Create main module directory
mkdir -p "$BASE_DIR"

# Create subdirectories
mkdir -p "$BASE_DIR/domain"
mkdir -p "$BASE_DIR/infrastructure/api"
mkdir -p "$BASE_DIR/application/services"
mkdir -p "$BASE_DIR/ui/components"

# Create placeholder files to ensure git tracks empty directories
touch "$BASE_DIR/domain/.gitkeep"
touch "$BASE_DIR/infrastructure/api/.gitkeep"
touch "$BASE_DIR/application/services/.gitkeep"
touch "$BASE_DIR/ui/components/.gitkeep"

# Make the script executable
chmod +x "$0"

echo -e "${GREEN}Module '$MODULE_NAME' created successfully with the following structure:${NC}"
echo -e "src/$MODULE_NAME/"
echo -e "├── domain/"
echo -e "├── infrastructure/"
echo -e "│   └── api/"
echo -e "├── application/"
echo -e "│   └── services/"
echo -e "└── ui/"
echo -e "    └── components/"