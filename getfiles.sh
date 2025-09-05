#!/bin/bash

# Output file
OUTPUT_FILE="extracted_content.txt"

# Colors for terminal output
GREEN='\033[0;32m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Clear/create output file
> "$OUTPUT_FILE"

# Header
echo "FILE CONTENT EXTRACTION REPORT" >> "$OUTPUT_FILE"
echo "Generated: $(date -Iseconds)" >> "$OUTPUT_FILE"
echo "Working directory: $(pwd)" >> "$OUTPUT_FILE"
echo "" >> "$OUTPUT_FILE"

# Counters
processed=0

echo -e "${BLUE}Extracting files from: $(pwd)${NC}"
echo ""

# Find and process all .ts and .vue files from current directory
while IFS= read -r file; do
    # Make path relative to current directory
    relpath="${file#./}"

    echo "================================================================================" >> "$OUTPUT_FILE"
    echo "PATH: $relpath" >> "$OUTPUT_FILE"
    echo "NAME: $(basename "$file")" >> "$OUTPUT_FILE"
    echo "================================================================================" >> "$OUTPUT_FILE"

    if [[ "$file" == *.vue ]]; then
        # For Vue files, remove style sections
        sed '/<style/,/<\/style>/d' "$file" >> "$OUTPUT_FILE"
    else
        # For TypeScript files, output as is
        cat "$file" >> "$OUTPUT_FILE"
    fi

    echo "" >> "$OUTPUT_FILE"
    echo "" >> "$OUTPUT_FILE"

    ((processed++))
    echo -e "${GREEN}✓${NC} Processed: $relpath"

done < <(find . -type f \( -name "*.ts" -o -name "*.vue" \) | sort)

# Summary
echo ""
echo "================================================================================"
echo -e "${GREEN}✅ Extraction complete!${NC}"
echo -e "${GREEN}📁 Output saved to: $OUTPUT_FILE${NC}"
echo -e "${GREEN}📊 Total files processed: $processed${NC}"
echo "================================================================================"