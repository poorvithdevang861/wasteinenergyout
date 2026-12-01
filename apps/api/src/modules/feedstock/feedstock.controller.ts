import { Controller, Get } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { queryMany } from '../../db/pool.js';

@ApiTags('feedstock')
@Controller('feedstock-categories')
export class FeedstockController {
  @Get()
  listCategories() {
    return queryMany(
      `SELECT id, parent_id AS "parentId", slug, name, description, examples,
              segregation_guidance AS "segregationGuidance",
              contamination_risks AS "contaminationRisks",
              default_unit AS "defaultUnit", sort_order AS "sortOrder"
       FROM feedstock_categories
       WHERE is_active = TRUE
       ORDER BY sort_order ASC, parent_id NULLS FIRST, name ASC`,
    );
  }
}
