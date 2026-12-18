import * as employeesService from './employees.service.js';
import { requireFields, parseEnum } from '../../lib/validate.js';

export async function list(req, res) {
  const employees = await employeesService.listEmployees();
  res.json(employees);
}

export async function create(req, res) {
  requireFields(req.body, ['name', 'email', 'password']);
  const { name, email, password, department } = req.body;

  // Role is optional and defaults to EMPLOYEE, so creating a manager
  // has to be deliberate rather than a typo.
  const role = req.body.role
    ? parseEnum(req.body.role, ['EMPLOYEE', 'MANAGER'], 'role')
    : 'EMPLOYEE';

  const employee = await employeesService.createEmployee({
    name, email, password, role, department,
  });

  // 201 Created, not 200: a new resource now exists.
  res.status(201).json(employee);
}
