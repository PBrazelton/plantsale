import {test} from 'node:test';
import assert from 'node:assert/strict';
import {filterOrders} from '../src/lib/orderFilter.js';
import {signOrders} from '../src/lib/exports.js';

const make=(n,extra={})=>({id:String(n).repeat(8)+'-0000-4000-8000-000000000000',status:'paid',customer_name:'Ann Smith',
  customer_email:'ann@example.org',customer_phone:'(612) 555-1234',
  order_items:[{plant_name:'New England Aster',quantity:3,short_qty:0,refunded_qty:0}],...extra});
const orders=[
  make(1),
  make(2,{pickup_label:'School garden'}),
  make(3,{customer_name:'Bo Lee',customer_email:'bo@example.org',customer_phone:null,status:'pending'}),
  make(4,{customer_name:'Cy Day',customer_phone:null,refund_review:true}),
  make(5,{status:'fulfilled'}),
  make(6,{customer_name:'Di Poe',customer_phone:null,order_items:[{plant_name:'Wild Lupine',quantity:3,short_qty:3,refunded_qty:3}]}),
];
const ids=(options)=>filterOrders(orders,options).map(o=>o.id[0]).join('');

test('orders are found by buyer, label, contact, number or plant, combined with status',()=>{
  assert.equal(ids(),'123456');
  assert.equal(ids({search:'  SMITH aster '}),'125');
  assert.equal(ids({search:'smith',status:'fulfilled'}),'5');
  assert.equal(ids({search:'school'}),'2');
  assert.equal(ids({search:'612-555-1234'}),'125');
  assert.equal(ids({search:'6125551234'}),'125');
  assert.equal(ids({search:'#33333333'}),'3');
  assert.equal(ids({search:'33333333'}),'3');
  assert.equal(ids({search:'lupine'}),'6');
  assert.equal(ids({status:'review'}),'4');
  assert.equal(ids({search:'nobody'}),'');
});
test('masked volunteer rows without contact details can be searched',()=>{
  const {customer_email:_e,customer_phone:_p,...masked}=make(7,{customer_name:'A. S.'});
  assert.equal(filterOrders([masked],{search:'aster'}).length,1);
  assert.equal(filterOrders([masked],{search:'5551234'}).length,0);
});
test('each paid order gets its own sign, except collected or fully unavailable orders',()=>{
  assert.deepEqual(signOrders(orders).map(o=>o.id[0]),['1','2','4']);
});
