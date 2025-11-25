import { Router } from 'express';
import {
  getTransactions,
  createTransaction,
  getFinancialSummary,
  getMarginReport,
} from './controller';

const router = Router();

router.get('/transactions', getTransactions);
router.get('/summary', getFinancialSummary);
router.get('/margins', getMarginReport);
router.post('/transactions', createTransaction);

export default router;


