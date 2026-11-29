import { Body, Controller, Get, Param, Patch, Post, Query, Request, UseGuards, ValidationPipe } from '@nestjs/common';
import { LabOrdersService } from './lab-orders.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { PermissionsGuard } from '../auth/guards/permissions.guard';
import { RequirePermissions } from '../auth/decorators/require-permissions.decorator';
import { CreateLabOrderDto, UpdateLabCostDto, UpdateLabStatusDto } from './dto/lab-orders.dto';

const pipe = new ValidationPipe({ whitelist: true });

@Controller('lab-orders')
@UseGuards(JwtAuthGuard, PermissionsGuard)
@RequirePermissions('lab:manage')
export class LabOrdersController {
  constructor(private readonly labOrders: LabOrdersService) {}

  @Get()
  list(@Query('status') status?: string, @Query('patientId') patientId?: string) {
    return this.labOrders.list({ status, patientId });
  }

  @Post()
  create(@Body(pipe) dto: CreateLabOrderDto, @Request() req: any) {
    return this.labOrders.create(dto, req.user.userId);
  }

  @Patch(':id/status')
  advance(@Param('id') id: string, @Body(pipe) dto: UpdateLabStatusDto) {
    return this.labOrders.advance(id, dto.status);
  }

  @Patch(':id/cost')
  updateCost(@Param('id') id: string, @Body(pipe) dto: UpdateLabCostDto) {
    return this.labOrders.updateCost(id, dto.cost);
  }
}
